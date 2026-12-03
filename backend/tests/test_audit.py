import pytest
from django.contrib.auth.models import User
from rest_framework.test import APIClient

from content.models import Project, Section
from publishing import github
from publishing.models import Change, PublishEvent

pytestmark = pytest.mark.django_db


@pytest.fixture(autouse=True)
def media(settings, tmp_path):
    settings.MEDIA_ROOT = tmp_path


@pytest.fixture
def api():
    client = APIClient()
    client.force_authenticate(User.objects.create_user("esteban", is_staff=True))
    return client


@pytest.fixture
def project():
    return Project.objects.create(slug="curvia", title="Curvia", summary="Antes", highlights=["Uno"])


def test_registra_solo_los_campos_que_cambian(api, project):
    api.patch(f"/api/admin/projects/{project.id}/", {"summary": "Después", "title": "Curvia"}, format="json")

    change = Change.objects.get()
    assert (change.action, change.kind, change.label, change.project_title) == ("updated", "project", "Curvia", "Curvia")
    assert change.fields == {"summary": ["Antes", "Después"]}
    assert change.user.username == "esteban"


def test_guardar_sin_cambios_no_registra_nada(api, project):
    api.patch(f"/api/admin/projects/{project.id}/", {"summary": "Antes"}, format="json")

    assert not Change.objects.exists()


def test_registra_creacion_y_borrado_con_el_proyecto(api, project):
    section_id = api.post("/api/admin/sections/", {"project": project.id, "title": "Contexto", "body": "Texto"}, format="json").json()["id"]
    api.delete(f"/api/admin/sections/{section_id}/")

    deleted, created = Change.objects.all()
    assert created.action == "created" and created.fields == {"title": [None, "Contexto"], "body": [None, "Texto"]}
    assert (deleted.action, deleted.label, deleted.project_id) == ("deleted", "Contexto", project.id)


def test_el_registro_sobrevive_al_borrado_del_proyecto(api, project):
    api.delete(f"/api/admin/projects/{project.id}/")

    assert Change.objects.get().project_title == "Curvia"


def test_registra_el_reordenamiento(api, project):
    first = Section.objects.create(project=project, title="A", body="x")
    second = Section.objects.create(project=project, title="B", body="x")

    api.post("/api/admin/sections/reorder/", {"ids": [second.id, first.id]}, format="json")

    change = Change.objects.get()
    assert (change.action, change.kind, change.project_title) == ("reordered", "section", "Curvia")
    assert change.fields["order"] == [
        [{"id": first.id, "label": "A"}, {"id": second.id, "label": "B"}],
        [{"id": second.id, "label": "B"}, {"id": first.id, "label": "A"}],
    ]


def test_repetir_orden_no_genera_otro_pendiente(api, project):
    first = Section.objects.create(project=project, title="A", body="x")
    second = Section.objects.create(project=project, title="B", body="x")
    payload = {"ids": [second.id, first.id]}
    assert api.post("/api/admin/sections/reorder/", payload, format="json").status_code == 204
    assert api.post("/api/admin/sections/reorder/", payload, format="json").status_code == 204
    assert Change.objects.count() == 1


def test_reordenar_rechaza_listas_mezcladas_e_incompletas(api, project):
    first = Section.objects.create(project=project, title="A", body="x")
    Section.objects.create(project=project, title="B", body="x")
    other = Project.objects.create(slug="otro", title="Otro", summary="x")
    third = Section.objects.create(project=other, title="C", body="x")
    for ids in ([first.id], [first.id, third.id], [first.id, first.id]):
        assert api.post("/api/admin/sections/reorder/", {"ids": ids}, format="json").status_code == 400
    assert not Change.objects.exists()


def test_revertir_edicion_pendiente_restaura_valor_y_conserva_traza(api, project, settings, monkeypatch):
    url = f"/api/admin/projects/{project.id}/"
    assert api.patch(url, {"summary": "Después"}, format="json").status_code == 200
    assert api.patch(url, {"summary": "Después"}, format="json").status_code == 200
    change = Change.objects.get()
    assert change.object_id == project.id
    assert api.post(f"/api/admin/publish/changes/{change.id}/undo/").status_code == 204
    project.refresh_from_db()
    assert project.summary == "Antes"
    change.refresh_from_db()
    assert change.reverted_at is not None
    history = api.get("/api/admin/publish/").json()
    assert history["pending"] == []
    assert history["reverted"][0]["id"] == change.id
    assert history["reverted"][0]["reverted_by"] == "esteban"
    assert api.get("/api/admin/publish/?pending_only=1").json() == {"pending": False}
    assert api.post(f"/api/admin/publish/changes/{change.id}/undo/").status_code == 409
    settings.GITHUB_TOKEN = "token"
    settings.GITHUB_REPO = "Ossarce/portfolio"
    sent = []
    monkeypatch.setattr(github, "dispatch_publish", lambda: sent.append(True))
    assert api.post("/api/admin/publish/").status_code == 204
    assert sent == []


def test_revertir_no_pisa_ediciones_posteriores_ni_cambios_publicados(api, project):
    url = f"/api/admin/projects/{project.id}/"
    api.patch(url, {"summary": "Medio"}, format="json")
    first = Change.objects.get()
    api.patch(url, {"summary": "Después"}, format="json")
    assert api.post(f"/api/admin/publish/changes/{first.id}/undo/").status_code == 409
    later = Change.objects.exclude(pk=first.pk).get()
    later.publish = PublishEvent.objects.create(ok=True)
    later.save(update_fields=["publish"])
    assert api.post(f"/api/admin/publish/changes/{later.id}/undo/").status_code == 409
    project.refresh_from_db()
    assert project.summary == "Después"


def test_revertir_reordenamiento_no_registra_otra_edicion(api, project):
    first = Section.objects.create(project=project, title="A", body="x")
    second = Section.objects.create(project=project, title="B", body="x")
    api.post("/api/admin/sections/reorder/", {"ids": [second.id, first.id]}, format="json")
    change = Change.objects.get()
    assert api.post(f"/api/admin/publish/changes/{change.id}/undo/").status_code == 204
    assert list(project.sections.all()) == [first, second]
    assert Change.objects.count() == 1


def test_borrado_no_guarda_el_contenido_ni_permite_restaurar(api, project):
    section = Section.objects.create(project=project, title="Contexto", body="No conservar al borrar")
    api.delete(f"/api/admin/sections/{section.id}/")
    change = Change.objects.get()
    assert change.object_id == section.id
    assert change.fields == {}
    assert api.post(f"/api/admin/publish/changes/{change.id}/undo/").status_code == 409


def test_revertir_creacion_pendiente_de_una_seccion(api, project):
    created = api.post("/api/admin/sections/", {"project": project.id, "title": "Duplicada", "body": "Texto"}, format="json")
    assert created.status_code == 201
    change = Change.objects.get()
    assert api.post(f"/api/admin/publish/changes/{change.id}/undo/").status_code == 204
    assert not project.sections.exists()
    assert Change.objects.count() == 1
    assert api.get("/api/admin/publish/").json()["reverted"][0]["id"] == change.id


def test_guardar_las_mismas_opciones_no_recrea_filas_ni_registra_cambios(api, project):
    options = [{"label": "A", "chosen": True, "points": ["Punto"]}, {"label": "B", "chosen": False, "points": []}]
    created = api.post("/api/admin/decisions/", {"project": project.id, "title": "Decisión", "rationale": "Motivo", "options": options}, format="json")
    assert created.status_code == 201
    decision = project.decisions.get()
    before = list(decision.options.values_list("pk", flat=True))
    assert api.patch(f"/api/admin/decisions/{decision.id}/", {"options": options}, format="json").status_code == 200
    assert list(decision.options.values_list("pk", flat=True)) == before
    assert Change.objects.count() == 1


def test_revertir_decision_recupera_opcion_elegida_y_sus_puntos(api, project):
    options = [{"label": "A", "chosen": True, "points": ["Punto"]}, {"label": "B", "chosen": False, "points": []}]
    created = api.post("/api/admin/decisions/", {"project": project.id, "title": "Decisión", "rationale": "Motivo", "options": options}, format="json")
    url = f"/api/admin/decisions/{created.json()['id']}/"
    modified = [{"label": "A", "chosen": False, "points": ["Otro"]}, {"label": "B", "chosen": True, "points": []}]
    assert api.patch(url, {"options": modified}, format="json").status_code == 200
    change = Change.objects.get(action="updated")
    assert api.post(f"/api/admin/publish/changes/{change.id}/undo/").status_code == 204
    assert api.get(url).json()["options"] == options


def test_auditoria_no_aparece_en_la_api_publica(api, project):
    api.patch(f"/api/admin/projects/{project.id}/", {"summary": "Después", "published": True}, format="json")
    client = APIClient()
    assert client.get("/api/admin/publish/").status_code == 403
    assert client.post("/api/admin/publish/changes/1/undo/").status_code == 403
    response = client.get(f"/api/public/projects/{project.slug}/").json()
    assert not {"changes", "pending", "reverted", "reverted_at"} & response.keys()


def test_registra_el_perfil(api):
    api.put("/api/admin/profile/", {"name": "Esteban", "role": "r", "headline": "h", "intro": "i"}, format="json")

    assert Change.objects.get().label == "Perfil"


def test_publicar_adjunta_los_cambios_pendientes(api, project, settings, monkeypatch):
    settings.GITHUB_TOKEN = "token"
    settings.GITHUB_REPO = "Ossarce/portfolio"
    monkeypatch.setattr(github, "dispatch_publish", lambda: None)
    api.patch(f"/api/admin/projects/{project.id}/", {"summary": "Después"}, format="json")
    assert len(api.get("/api/admin/publish/").json()["pending"]) == 1

    response = api.post("/api/admin/publish/")

    assert len(response.json()["changes"]) == 1
    history = api.get("/api/admin/publish/").json()
    assert history["pending"] == []
    assert history["events"][0]["changes"][0]["fields"] == {"summary": ["Antes", "Después"]}


def test_una_publicacion_fallida_deja_los_cambios_pendientes(api, project, settings, monkeypatch):
    settings.GITHUB_TOKEN = "token"
    settings.GITHUB_REPO = "Ossarce/portfolio"

    def fail():
        raise github.PublishError("GitHub respondió 500.")

    monkeypatch.setattr(github, "dispatch_publish", fail)
    api.patch(f"/api/admin/projects/{project.id}/", {"summary": "Después"}, format="json")

    api.post("/api/admin/publish/")

    assert PublishEvent.objects.get().changes.count() == 0
    assert Change.objects.filter(publish__isnull=True).count() == 1
