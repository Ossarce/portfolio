import shutil
import subprocess
import sys
from pathlib import Path

import dj_database_url
from dotenv import dotenv_values

SCRIPT = Path(__file__).resolve().parents[2] / "deploy" / "domcloud_env.py"


def run(root, *args):
    return subprocess.run([sys.executable, root / "deploy" / "domcloud_env.py", *args], capture_output=True, text=True)


def make_repo(tmp_path):
    for folder in ("deploy", "backend", "web"):
        (tmp_path / folder).mkdir()
    shutil.copy(SCRIPT, tmp_path / "deploy")
    return tmp_path


def test_crea_los_env_con_una_contrasena_con_simbolos(tmp_path):
    root = make_repo(tmp_path)

    result = run(root, "portfolio.domcloud.dev", "portfolio_db", "portfolio", "p@ss/w:rd$'x")

    assert result.returncode == 0, result.stderr
    backend = dotenv_values(root / "backend" / ".env")
    assert backend["DJANGO_SETTINGS_MODULE"] == "config.settings.prod"
    assert backend["DJANGO_ALLOWED_HOSTS"] == "portfolio.domcloud.dev"
    assert len(backend["DJANGO_SECRET_KEY"]) >= 50
    database = dj_database_url.parse(backend["DATABASE_URL"])
    assert database["PASSWORD"] == "p@ss/w:rd$'x"
    assert database["NAME"] == "portfolio_db"
    assert dotenv_values(root / "web" / ".env.production") == {"API_URL": "https://portfolio.domcloud.dev"}


def test_no_pisa_un_env_existente(tmp_path):
    root = make_repo(tmp_path)
    (root / "backend" / ".env").write_text("DJANGO_SECRET_KEY=a-mano\n")

    run(root, "portfolio.domcloud.dev", "db", "user", "pass")

    assert (root / "backend" / ".env").read_text() == "DJANGO_SECRET_KEY=a-mano\n"


def test_falla_sin_datos_del_sitio(tmp_path):
    root = make_repo(tmp_path)

    result = run(root, "portfolio.domcloud.dev", "", "user", "pass")

    assert result.returncode != 0
    assert not (root / "backend" / ".env").exists()
