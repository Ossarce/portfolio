#!/usr/bin/env bash
# Compila en una carpeta aparte y la cambia solo si el build termina bien: si falla, sigue en línea la versión anterior.
set -euo pipefail

app="$1"
cd "$(dirname "$0")/../$app"
rm -rf dist-next dist-prev

case "$app" in
  web)
    ASTRO_OUT_DIR=dist-next npm run build
    # El panel compara esta hora con cada publicación para saber si ya llegó al sitio.
    printf '{"built_at":"%s"}\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" > dist-next/build.json
    ;;
  panel) npx ng build --output-path dist-next/panel ;;
  *) echo "Uso: build.sh web|panel" >&2; exit 1 ;;
esac

if [ -d dist ]; then mv dist dist-prev; fi
mv dist-next dist
rm -rf dist-prev
