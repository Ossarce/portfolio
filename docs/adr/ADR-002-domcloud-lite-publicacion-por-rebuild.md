# ADR-002: DOM Cloud Lite y publicación por recompilación

- **Estado:** aceptada
- **Fecha:** 2026-12-02

## Contexto

DOM Cloud Lite no permite procesos permanentes ni cron. Python corre bajo Passenger, que levanta el proceso por petición.

## Decisión

- Django bajo Passenger; todo se resuelve dentro de la petición.
- El botón **Publicar** del panel dispara un `repository_dispatch` que recompila `web/` vía webhook.
- Workflows separados: `Tests` en cada push y PR; `Deploy` solo tras `Tests` exitoso en `main`.

## Alternativas

- **Recompilar en cada guardado:** agota el límite de 50 deploys diarios.
- **VPS con Docker Compose:** más control, más mantenimiento.
- **SSR:** sin paso de publicar, pero requiere un proceso permanente.

## Consecuencias

- Publicar es explícito y queda registrado.
- Nada depende de tareas en segundo plano; el correo de contacto se envía en la petición.
