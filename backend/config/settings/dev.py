import dj_database_url

from .base import *  # noqa: F403
from .base import INSTALLED_APPS, MIDDLEWARE, TEMPLATES

DEBUG = True
SECRET_KEY = "dev-only-insecure-key"

# 5434 para no chocar con el Postgres de otros proyectos locales.
DATABASES = {
    "default": dj_database_url.config(
        default="postgres://portfolio:portfolio@localhost:5434/portfolio",
        conn_max_age=60,
    )
}

# Solo en local, mientras no exista el panel.
INSTALLED_APPS = [*INSTALLED_APPS, "django.contrib.admin", "django.contrib.messages"]
MIDDLEWARE = [*MIDDLEWARE, "django.contrib.messages.middleware.MessageMiddleware"]
TEMPLATES[0]["OPTIONS"]["context_processors"].append("django.contrib.messages.context_processors.messages")
