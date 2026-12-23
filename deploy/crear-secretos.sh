#!/usr/bin/env bash
# Crea ~/tracking-site.env una sola vez, con permisos 600. Los secretos nacen en el VPS y no salen de ahí.
# Uso: deploy/crear-secretos.sh https://direccion
set -euo pipefail
ARCHIVO="$HOME/tracking-site.env"
URL="${1:?falta la dirección, por ejemplo https://tracking.ejemplo.com}"
[[ "$URL" =~ ^https://[a-z0-9.-]+$ ]] || { echo "Dirección inválida" >&2; exit 2; }
[ -e "$ARCHIVO" ] && { echo "$ARCHIVO ya existe; no lo cambio." >&2; exit 1; }
umask 077
cat > "$ARCHIVO" <<EOF
APP_URL=$URL
POSTGRES_PASSWORD=$(openssl rand -hex 24)
APP_DB_PASSWORD=$(openssl rand -hex 24)
EOF
echo "Listo: $ARCHIVO"
