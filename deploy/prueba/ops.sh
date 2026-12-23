#!/usr/bin/env bash
# Corre un script de scripts/ contra la base del ambiente de prueba.
#   deploy/prueba/ops.sh create-admin.ts correo@ejemplo.com "Nombre"
#   deploy/prueba/ops.sh prueba-campo.ts PLACA "2026-12-24 08:00" "2026-12-24 12:00"
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../.."
CASA="$HOME/tracking-prueba"
RELEASE="$(cat "$CASA/publicado")"
export RELEASE APK_DIR="$CASA/apk"
SCRIPT="${1:?falta el script}"
shift
docker compose --env-file "$CASA/secretos.env" -f deploy/prueba/compose.yml --profile ops run --rm --no-deps -T ops \
  node_modules/.bin/tsx "scripts/$SCRIPT" "$@"
