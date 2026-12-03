import secrets
import sys
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parent.parent


def write_once(path, lines):
    if path.exists():
        print(f"{path.relative_to(ROOT)} ya existe: no se modifica.")
        return
    path.write_text("\n".join(lines) + "\n")
    path.chmod(0o600)
    print(f"{path.relative_to(ROOT)} creado.")


def main(domain, database, username, password):
    # El usuario y la contraseña van codificados: la URL se rompería con símbolos como @, / o :.
    database_url = f"postgres://{quote(username, safe='')}:{quote(password, safe='')}@localhost/{database}"

    write_once(ROOT / "backend" / ".env", [
        "DJANGO_SETTINGS_MODULE=config.settings.prod",
        f"DJANGO_SECRET_KEY='{secrets.token_urlsafe(50)}'",
        f"DJANGO_ALLOWED_HOSTS={domain}",
        f"DJANGO_CSRF_TRUSTED_ORIGINS=https://{domain}",
        f"DATABASE_URL='{database_url}'",
        "GITHUB_TOKEN=",
        "GITHUB_REPO=Ossarce/portfolio",
    ])
    write_once(ROOT / "web" / ".env.production", [f"API_URL=https://{domain}"])


if __name__ == "__main__":
    args = sys.argv[1:]
    if len(args) != 4 or not all(args):
        sys.exit("Uso: domcloud_env.py DOMINIO BASE USUARIO CONTRASEÑA")
    main(*args)
