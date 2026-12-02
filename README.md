# Portfolio

[![Tests](https://github.com/Ossarce/portfolio/actions/workflows/tests.yml/badge.svg)](https://github.com/Ossarce/portfolio/actions/workflows/tests.yml)
[![Deploy](https://github.com/Ossarce/portfolio/actions/workflows/deploy.yml/badge.svg)](https://github.com/Ossarce/portfolio/actions/workflows/deploy.yml)

Portfolio con contenido editable desde un panel propio.

| Carpeta | Qué es | Stack |
|---|---|---|
| `backend/` | API y modelo de contenido | Django, DRF, PostgreSQL |
| `web/` | Sitio público estático | Astro |
| `panel/` | Panel de administración (`/panel`) | Angular |
| `docs/adr/` | Decisiones de arquitectura | |

## Desarrollo local

Requiere Python 3.14, Node 24 y Docker.

```bash
docker compose up -d
cd backend && python -m venv .venv && . .venv/bin/activate
pip install -r requirements-dev.txt && cp .env.example .env
python manage.py migrate && python manage.py runserver
```

```bash
cd web && npm install && npm run dev
cd panel && npm install && npm start
```

## Tests

```bash
cd backend && pytest
cd panel && npm test
```

## Decisiones

- [ADR-001](docs/adr/ADR-001-monorepo-django-astro-angular.md): monorepo con Django, Astro y Angular
- [ADR-002](docs/adr/ADR-002-domcloud-lite-publicacion-por-rebuild.md): DOM Cloud Lite y publicación por recompilación
