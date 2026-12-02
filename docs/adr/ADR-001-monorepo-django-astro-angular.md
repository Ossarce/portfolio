# ADR-001: Monorepo con Django, Astro y Angular

- **Estado:** aceptada
- **Fecha:** 2026-12-02

## Contexto

Se necesita un sitio público rápido, contenido editable y un panel propio. Un campo nuevo toca el modelo, la API, el panel y el sitio a la vez.

## Decisión

Un repositorio con tres aplicaciones:

- `backend/`: Django + DRF sobre PostgreSQL.
- `web/`: Astro estático; lee la API al compilar.
- `panel/`: Angular en `/panel`, con la sesión de Django.

## Alternativas

- **CMS de terceros:** rápido, pero sin control del modelo ni del panel.
- **Admin de Django:** menos trabajo, edición limitada.
- **Next.js con SSR:** requiere un proceso Node permanente (ADR-002).
- **Repos separados:** cada cambio de modelo exige tres PR.

## Consecuencias

- Un cambio atraviesa las tres apps en un commit y un CI.
- El sitio no depende de la API en tiempo de visita.
- Los cambios llegan al sitio al publicar.
