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
