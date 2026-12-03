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
python manage.py migrate && python manage.py seed_content
python manage.py runserver
```

El sitio lee la API al compilar, así que necesita el backend corriendo.

```bash
cd web && npm install && npm run dev
cd panel && npm install && npm start
```

## Ambientes

| | Dev (local) | Prod |
|---|---|---|
| Django | `config.settings.dev`: DEBUG y admin en `/admin/` | `config.settings.prod`: sin admin, variables obligatorias |
| PostgreSQL | `compose.yaml` | La del servidor |
| Astro | `npm run dev` contra `localhost:8000` | `npm run build` con `API_URL` obligatoria |
| Angular | `npm start` con proxy a Django | `npm run build`, servido en `/panel/` |

Variables de producción: [`deploy/env.production.example`](deploy/env.production.example).

El panel usa la sesión de Django: entra cualquier usuario `staff` (`python manage.py createsuperuser`).

## Deploy

DOM Cloud. El primer deploy se hace pegando [`deploy/domcloud.yml`](deploy/domcloud.yml) al crear el sitio; desde ahí, cada push a `main` con `Tests` en verde despliega solo.

**Publicar** en el panel dispara el workflow `Publish`, que recompila solo el sitio. Necesita `GITHUB_TOKEN` (token fino del repo con permiso *Contents: write*) y `GITHUB_REPO` en `backend/.env`.

## Tests

```bash
cd backend && pytest
cd panel && npm test
```

## Decisiones

- [ADR-001](docs/adr/ADR-001-monorepo-django-astro-angular.md): monorepo con Django, Astro y Angular
- [ADR-002](docs/adr/ADR-002-domcloud-lite-publicacion-por-rebuild.md): DOM Cloud Lite y publicación por recompilación
