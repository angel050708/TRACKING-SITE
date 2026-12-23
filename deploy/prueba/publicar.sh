#!/usr/bin/env bash
# Publica el ambiente de prueba del producto. Se corre en el VPS, desde ~/tracking-prueba/app.
# No toca la demo ni otros proyectos: solo agrega su propia ruta al Caddy compartido.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../.."
CASA="$HOME/tracking-prueba"
SECRETOS="$CASA/secretos.env"
RUTAS="$HOME/guerrero-caddy-routes"
RUTA="$RUTAS/tracking-prueba.caddy"
CADDY="guerrero-staging-caddy-1"

[ -z "$(git status --porcelain)" ] || { echo "Hay cambios sin commit." >&2; exit 1; }
mkdir -p "$CASA/apk"
if [ ! -e "$SECRETOS" ]; then
  URL="${1:?la primera vez falta la dirección, por ejemplo https://tracking-prueba.ejemplo.com}"
  [[ "$URL" =~ ^https://[a-z0-9.-]+$ ]] || { echo "Dirección inválida" >&2; exit 2; }
  (
    umask 077
    cat > "$SECRETOS" <<EOF
APP_URL=$URL
POSTGRES_PASSWORD=$(openssl rand -hex 24)
APP_DB_PASSWORD=$(openssl rand -hex 24)
EOF
  )
fi
ORIGEN="$(grep '^APP_URL=' "$SECRETOS" | cut -d= -f2-)"
ANTERIOR="$(cat "$CASA/publicado" 2>/dev/null || true)"
RELEASE="$(git rev-parse --short HEAD)"
export RELEASE APK_DIR="$CASA/apk"
# La huella la escribe deploy/prueba/apk.sh al compilar.
ANDROID_CERT_SHA256="$(cat "$CASA/apk/huella" 2>/dev/null || true)"
export ANDROID_CERT_SHA256
compose() { docker compose --env-file "$SECRETOS" -f deploy/prueba/compose.yml "$@"; }

(
  exec 8>"$HOME/tracking-site/candado"
  flock -w 900 8 || { echo "Hay otra corrida pesada en curso" >&2; exit 1; }
  compose build migrar tracking-prueba-web
)
if ! compose up -d --no-build --wait tracking-prueba-web; then
  echo "La versión $RELEASE no arrancó." >&2
  if [ -n "$ANTERIOR" ] && [ "$ANTERIOR" != "$RELEASE" ]; then
    RELEASE="$ANTERIOR" compose up -d --no-build --no-deps --wait tracking-prueba-web && echo "Sigue publicada $ANTERIOR." >&2
  fi
  exit 1
fi

(
  # El mismo candado que usan los otros proyectos al tocar este Caddy.
  exec 9>"$RUTAS/deploy.lock"
  flock -w 120 9 || { echo "Otro proyecto está publicando; intenta en un rato." >&2; exit 1; }
  VIEJA="$(mktemp)"
  EXISTIA=0
  if [ -e "$RUTA" ]; then EXISTIA=1; cp "$RUTA" "$VIEJA"; fi
  deshacer() {
    if [ "$EXISTIA" = 1 ]; then cat "$VIEJA" > "$RUTA"; else rm -f "$RUTA"; fi
    rm -f "$VIEJA"
    echo "La ruta de Caddy no se aplicó; quedó como estaba." >&2
  }
  trap deshacer EXIT
  umask 077
  sed -e "s|__HOST__|${ORIGEN#https://}|" -e 's|tracking-web:3000|tracking-prueba-web:3000|' deploy/tracking-site.caddy > "$RUTA"
  # Si la configuración completa no es válida, no se recarga y los otros sitios ni se enteran.
  docker exec "$CADDY" caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null 2>&1
  docker exec "$CADDY" caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile
  trap - EXIT
  rm -f "$VIEJA"
)
echo "$RELEASE" > "$CASA/publicado"
for imagen in tracking-prueba-web tracking-prueba-ops; do
  docker images "$imagen" --format '{{.Tag}}' | grep -vxE "$RELEASE|${ANTERIOR:-$RELEASE}" | xargs -r -I{} docker rmi "$imagen:{}" >/dev/null || true
done
# La caché de compilación es de todo el VPS. Mismo límite que usan los otros proyectos.
docker builder prune -f --keep-storage 10GB >/dev/null || echo "No se pudo limpiar la caché de compilación" >&2
echo "Publicado $RELEASE en $ORIGEN"
