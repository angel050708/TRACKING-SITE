#!/usr/bin/env bash
# Respaldo de la base en ~/tracking-site/respaldos. Conserva 7 días. Corre a diario por cron.
set -euo pipefail
umask 077
DESTINO="$HOME/tracking-site/respaldos"
FECHA="$(date +%Y-%m-%d_%H%M%S)"
mkdir -p "$DESTINO"
docker exec tracking-site-postgres-1 pg_dump -U tracking -d tracking --format=custom > "$DESTINO/$FECHA.dump.parcial"
mv "$DESTINO/$FECHA.dump.parcial" "$DESTINO/$FECHA.dump"
find "$DESTINO" -maxdepth 1 -type f -name '*.dump*' -mtime +7 -delete
echo "Respaldo $FECHA listo"
