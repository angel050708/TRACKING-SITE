#!/usr/bin/env bash
# Crea al administrador o le da una contraseña nueva, que se muestra una sola vez en esta pantalla.
# Uso: deploy/admin.sh correo@ejemplo.com "Nombre"
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
RELEASE="$(cat "$HOME/tracking-site/publicado")"
export RELEASE
docker compose --env-file "$HOME/tracking-site.env" -f deploy/compose.yml run --rm --no-deps -T demo \
  node_modules/.bin/tsx scripts/create-admin.ts "${1:?falta el correo}" "${2:?falta el nombre}"
