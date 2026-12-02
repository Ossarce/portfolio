import pytest


@pytest.mark.django_db
def test_health_responde_ok_con_la_base_disponible(client):
    response = client.get("/api/health/")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
