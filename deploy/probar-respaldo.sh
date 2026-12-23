#!/usr/bin/env bash
# Restaura el respaldo más reciente en una base desechable y cuenta lo que trae. No toca producción.
set -euo pipefail
ULTIMO="$(find "$HOME/tracking-site/respaldos" -maxdepth 1 -name '*.dump' | sort | tail -1)"
[ -n "$ULTIMO" ] || { echo "No hay respaldos" >&2; exit 1; }
PRUEBA="tracking-restauracion-$$"
# Trae datos reales y no pide contraseña: sin red.
docker run -d --rm --name "$PRUEBA" --network none --memory 384m -e POSTGRES_USER=tracking -e POSTGRES_DB=tracking -e POSTGRES_HOST_AUTH_METHOD=trust postgres:18 >/dev/null
trap 'docker stop "$PRUEBA" >/dev/null' EXIT
until docker exec "$PRUEBA" pg_isready -q -h 127.0.0.1 -U tracking -d tracking; do sleep 1; done
docker exec "$PRUEBA" psql -q -h 127.0.0.1 -U tracking -d tracking -c 'CREATE ROLE tracking_app'
docker exec -i "$PRUEBA" pg_restore -h 127.0.0.1 -U tracking -d tracking --exit-on-error < "$ULTIMO"
docker exec "$PRUEBA" psql -h 127.0.0.1 -U tracking -d tracking -Atc \
  "SELECT 'vehículos ' || count(*) FROM vehicle UNION ALL SELECT 'posiciones ' || count(*) FROM position UNION ALL SELECT 'viajes ' || count(*) FROM trip"
echo "Se restauró $(basename "$ULTIMO")"
