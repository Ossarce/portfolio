import io

import pytest
from django.contrib.auth.models import User
from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image
from rest_framework.test import APIClient

from content.models import Decision, Project, ProjectImage, Section
from publishing import github
from publishing.models import PublishEvent

pytestmark = pytest.mark.django_db


@pytest.fixture(autouse=True)
def media(settings, tmp_path):
    settings.MEDIA_ROOT = tmp_path
    cache.clear()


@pytest.fixture
def staff():
    return User.objects.create_user("esteban", password="una-clave-larga-123", is_staff=True)


@pytest.fixture
def api(staff):
    client = APIClient()
    client.force_authenticate(staff)
    return client


@pytest.fixture
def project():
    return Project.objects.create(slug="curvia", title="Curvia", summary="x")


def png(width=2000, height=1000):
    buffer = io.BytesIO()
    Image.new("RGB", (width, height), "teal").save(buffer, "PNG")
    return SimpleUploadedFile("captura.png", buffer.getvalue(), content_type="image/png")


# --- Sesión

def test_sesion_anonima_entrega_cookie_csrf():
    response = APIClient().get("/api/auth/session/")

    assert response.json() == {"authenticated": False}
    assert "csrftoken" in response.cookies


def test_login_exige_csrf(staff):
    client = APIClient(enforce_csrf_checks=True)

    response = client.post("/api/auth/login/", {"username": "esteban", "password": "una-clave-larga-123"})

    assert response.status_code == 403


def test_login_con_csrf_abre_sesion(staff):
    client = APIClient(enforce_csrf_checks=True)
    token = client.get("/api/auth/session/").cookies["csrftoken"].value

    response = client.post(
        "/api/auth/login/", {"username": "esteban", "password": "una-clave-larga-123"}, HTTP_X_CSRFTOKEN=token
    )

    assert response.status_code == 200
    assert client.get("/api/auth/session/").json()["user"]["username"] == "esteban"


def test_login_rechaza_usuarios_que_no_son_staff():
    User.objects.create_user("visita", password="una-clave-larga-123")

    response = APIClient().post("/api/auth/login/", {"username": "visita", "password": "una-clave-larga-123"})

    assert response.status_code == 400


def test_login_limita_intentos(staff):
    client = APIClient()
    for _ in range(5):
        client.post("/api/auth/login/", {"username": "esteban", "password": "mala"})

    response = client.post("/api/auth/login/", {"username": "esteban", "password": "una-clave-larga-123"})

    assert response.status_code == 429


@pytest.mark.parametrize("url", ["/api/admin/projects/", "/api/admin/profile/", "/api/admin/publish/"])
def test_admin_cerrado_para_anonimos_y_no_staff(url):
    assert APIClient().get(url).status_code == 403
    client = APIClient()
    client.force_authenticate(User.objects.create_user("visita"))
    assert client.get(url).status_code == 403


# --- Proyectos

def test_crea_proyecto_con_tecnologias_y_destacados(api):
    response = api.post(
        "/api/admin/projects/",
        {"slug": "nuevo", "title": "Nuevo", "summary": "Resumen", "highlights": ["Uno", "  "], "technologies": ["Django", "Astro"]},
        format="json",
    )

    assert response.status_code == 201, response.json()
    assert response.json()["highlights"] == ["Uno"]
    assert sorted(response.json()["technologies"]) == ["Astro", "Django"]


def test_borradores_no_salen_en_la_api_publica(api, project):
    api.patch(f"/api/admin/projects/{project.id}/", {"published": False}, format="json")

    assert APIClient().get("/api/public/projects/curvia/").status_code == 404


def test_reordena_proyectos(api, project):
    other = Project.objects.create(slug="otro", title="Otro", summary="x")

    response = api.post("/api/admin/projects/reorder/", {"ids": [other.id, project.id]}, format="json")

    assert response.status_code == 204
    assert list(Project.objects.values_list("slug", flat=True)) == ["otro", "curvia"]


# --- Imágenes

def test_sube_imagen_y_la_normaliza_a_webp(api, project, tmp_path):
    response = api.post("/api/admin/images/", {"project": project.id, "image": png(), "alt": "Captura"}, format="multipart")

    assert response.status_code == 201, response.json()
    data = response.json()
    assert data["url"].endswith(".webp")
    assert (data["width"], data["height"]) == (1440, 720)


def test_rechaza_archivos_que_no_son_imagen(api, project):
    fake = SimpleUploadedFile("nota.png", b"no soy una imagen", content_type="image/png")

    response = api.post("/api/admin/images/", {"project": project.id, "image": fake, "alt": "x"}, format="multipart")

    assert response.status_code == 400


def test_borrar_imagen_borra_el_archivo(api, project, tmp_path):
    image_id = api.post("/api/admin/images/", {"project": project.id, "image": png(), "alt": "x"}, format="multipart").json()["id"]
    path = ProjectImage.objects.get(id=image_id).image.path

    api.delete(f"/api/admin/images/{image_id}/")

    assert not ProjectImage.objects.exists()
    assert not (tmp_path / path).exists()


def test_filtra_elementos_por_proyecto(api, project):
    other = Project.objects.create(slug="otro", title="Otro", summary="x")
    Section.objects.create(project=project, title="Mía", body="x")
    Section.objects.create(project=other, title="Ajena", body="x")

    response = api.get(f"/api/admin/sections/?project={project.id}")

    assert [s["title"] for s in response.json()] == ["Mía"]


# --- Decisiones

def test_decision_con_sus_opciones(api, project):
    response = api.post(
        "/api/admin/decisions/",
        {
            "project": project.id,
            "title": "Cifrar",
            "rationale": "Privacidad",
            "options": [
                {"label": "Servidor", "points": ["Simple"], "chosen": False},
                {"label": "Extremo a extremo", "points": ["Privado"], "chosen": True},
            ],
        },
        format="json",
    )

    assert response.status_code == 201, response.json()
    assert Decision.objects.get().options.filter(chosen=True).get().label == "Extremo a extremo"


@pytest.mark.parametrize("chosen", [(False, False), (True, True)])
def test_decision_exige_una_sola_elegida(api, project, chosen):
    options = [{"label": f"Opción {i}", "points": [], "chosen": c} for i, c in enumerate(chosen)]

    response = api.post(
        "/api/admin/decisions/", {"project": project.id, "title": "x", "rationale": "x", "options": options}, format="json"
    )

    assert response.status_code == 400


# --- Perfil

def test_edita_el_perfil(api):
    payload = {"name": "Esteban", "role": "Software engineer", "headline": "Hola", "intro": "Bajada"}

    assert api.put("/api/admin/profile/", payload, format="json").status_code == 200
    assert APIClient().get("/api/public/profile/").json()["headline"] == "Hola"


# --- Publicar

def test_publicar_sin_configurar(api):
    assert api.post("/api/admin/publish/").status_code == 503


@pytest.fixture
def configured(settings):
    settings.GITHUB_TOKEN = "token"
    settings.GITHUB_REPO = "Ossarce/portfolio"


def test_publicar_registra_el_evento(api, configured, monkeypatch):
    monkeypatch.setattr(github, "dispatch_publish", lambda: None)

    response = api.post("/api/admin/publish/")

    assert response.status_code == 201
    assert PublishEvent.objects.get().ok


def test_publicar_registra_el_error(api, configured, monkeypatch):
    def fail():
        raise github.PublishError("GitHub respondió 401.")

    monkeypatch.setattr(github, "dispatch_publish", fail)

    response = api.post("/api/admin/publish/")

    assert response.status_code == 502
    assert PublishEvent.objects.get().detail == "GitHub respondió 401."


def test_publicar_respeta_el_limite_diario(api, staff, configured, monkeypatch):
    monkeypatch.setattr(github, "dispatch_publish", lambda: None)
    PublishEvent.objects.bulk_create(PublishEvent(user=staff, ok=True) for _ in range(40))

    assert api.post("/api/admin/publish/").status_code == 429
