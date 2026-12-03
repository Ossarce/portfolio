import datetime
import io

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image
from rest_framework.test import APIClient

from content.models import Decision, DecisionOption, Experience, Profile, Project, ProjectImage, Result, Section, Technology

pytestmark = pytest.mark.django_db


@pytest.fixture
def client():
    return APIClient()


@pytest.fixture
def project():
    project = Project.objects.create(slug="curvia", title="Curvia", summary="Evaluación pediátrica", published=True, order=2)
    project.technologies.add(Technology.objects.create(name="Supabase"))
    return project


def test_perfil_sin_cargar_responde_404(client):
    assert client.get("/api/public/profile/").status_code == 404


def test_perfil_es_publico(client):
    Profile.objects.create(name="Esteban", role="Software engineer", headline="Hola", intro="Bajada", about="Sobre mí")

    response = client.get("/api/public/profile/")

    assert response.status_code == 200
    assert response.json()["name"] == "Esteban"
    assert response.json()["about"] == "Sobre mí"


def test_perfil_es_unico():
    Profile(name="A", role="r", headline="h", intro="i").save()
    Profile(name="B", role="r", headline="h", intro="i").save()

    assert list(Profile.objects.values_list("name", flat=True)) == ["B"]


def test_lista_solo_proyectos_publicados_en_orden(client, project):
    Project.objects.create(slug="borrador", title="Borrador", summary="x", published=False)
    Project.objects.create(slug="primero", title="Primero", summary="x", published=True, order=1)

    response = client.get("/api/public/projects/")

    assert [p["slug"] for p in response.json()] == ["primero", "curvia"]
    assert response.json()[1]["technologies"] == ["Supabase"]
    assert response.json()[1]["cover"] is None


def test_detalle_de_borrador_responde_404(client):
    Project.objects.create(slug="borrador", title="Borrador", summary="x", published=False)

    assert client.get("/api/public/projects/borrador/").status_code == 404


def test_detalle_incluye_secciones_decisiones_y_resultados(client, project):
    Section.objects.create(project=project, title="Resumen", body="Texto")
    decision = Decision.objects.create(project=project, title="Cifrar", rationale="Privacidad")
    DecisionOption.objects.create(decision=decision, label="Cifrado E2E", points=["El servidor no lee datos"], chosen=True)
    Result.objects.create(project=project, label="Tiempo de carga")

    data = client.get("/api/public/projects/curvia/").json()

    assert data["sections"] == [{"title": "Resumen", "body": "Texto"}]
    assert data["decisions"][0]["options"] == [
        {"label": "Cifrado E2E", "points": ["El servidor no lee datos"], "chosen": True}
    ]
    assert data["results"] == [{"label": "Tiempo de carga", "value": ""}]


def test_experiencia_es_publica(client):
    Experience.objects.create(company="Acme", role="Engineer", start=datetime.date(2020, 1, 1))

    data = client.get("/api/public/experience/").json()

    assert data[0]["company"] == "Acme"
    assert data[0]["end"] is None


@pytest.mark.parametrize("method", ["post", "put", "patch", "delete"])
def test_api_publica_es_de_solo_lectura(client, project, method):
    response = getattr(client, method)("/api/public/projects/curvia/", {})

    assert response.status_code == 405


def test_detalle_incluye_la_galeria_en_orden(client, project, settings, tmp_path):
    settings.MEDIA_ROOT = tmp_path
    buffer = io.BytesIO()
    Image.new("RGB", (30, 20)).save(buffer, "WEBP")
    for order, alt in [(1, "Segunda"), (0, "Primera")]:
        ProjectImage.objects.create(
            project=project, alt=alt, order=order, image=SimpleUploadedFile(f"{alt}.webp", buffer.getvalue())
        )

    images = client.get("/api/public/projects/curvia/").json()["images"]

    assert [i["alt"] for i in images] == ["Primera", "Segunda"]
    assert images[0]["url"].startswith("/media/projects/gallery/")
    assert (images[0]["width"], images[0]["height"]) == (30, 20)
