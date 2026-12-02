import os
import subprocess
import sys

import pytest

PROD_ENV = {
    "DJANGO_SETTINGS_MODULE": "config.settings.prod",
    "DJANGO_SECRET_KEY": "x" * 50,
    "DJANGO_ALLOWED_HOSTS": "example.com",
    "DATABASE_URL": "postgres://u:p@localhost:5432/db",
}


def load_prod(env):
    # Proceso aparte: los settings de Django se cargan una sola vez por proceso.
    code = "import django; django.setup(); from django.conf import settings; print(settings.DEBUG, 'django.contrib.admin' in settings.INSTALLED_APPS)"
    clean = {k: v for k, v in os.environ.items() if not k.startswith(("DJANGO_", "DATABASE_"))}
    return subprocess.run([sys.executable, "-c", code], env={**clean, **env}, capture_output=True, text=True)


def test_prod_sin_debug_ni_admin():
    result = load_prod(PROD_ENV)

    assert result.returncode == 0, result.stderr
    assert result.stdout.split() == ["False", "False"]


@pytest.mark.parametrize("missing", ["DJANGO_SECRET_KEY", "DJANGO_ALLOWED_HOSTS", "DATABASE_URL"])
def test_prod_exige_variables(missing):
    env = {k: v for k, v in PROD_ENV.items() if k != missing}

    result = load_prod(env)

    assert result.returncode != 0
    assert f"Falta la variable de entorno {missing}" in result.stderr


def test_admin_disponible_en_dev(client):
    assert client.get("/admin/login/").status_code == 200
