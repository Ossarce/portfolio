import datetime

import pytest
from rest_framework.test import APIClient

from content.models import Decision, DecisionOption, Experience, Profile, Project, Result, Section, Technology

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
    Profile.objects.create(name="Esteban", role="Software engineer", headline="Hola", intro="Bajada")

    response = client.get("/api/public/profile/")

    assert response.status_code == 200
    assert response.json()["name"] == "Esteban"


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
