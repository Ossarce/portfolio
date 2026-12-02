import os
from pathlib import Path

from dotenv import load_dotenv


def load(default_settings):
    # El .env puede fijar DJANGO_SETTINGS_MODULE: por eso se carga antes de elegir los settings.
    load_dotenv(Path(__file__).resolve().parent.parent / ".env")
    os.environ.setdefault("DJANGO_SETTINGS_MODULE", default_settings)
