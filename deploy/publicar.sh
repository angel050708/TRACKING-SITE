#!/usr/bin/env bash
# Publica la versión actual del repositorio. Se corre en el VPS, desde ~/tracking-site/app.
# Volver atrás: RELEASE=<commit anterior> deploy/publicar.sh --sin-construir
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
SECRETOS="$HOME/tracking-site.env"
PUBLICADO="$HOME/tracking-site/publicado"
RUTAS="$HOME/guerrero-caddy-routes"
RUTA="$RUTAS/tracking-site.caddy"
CADDY="guerrero-staging-caddy-1"

[ -r "$SECRETOS" ] || { echo "Falta $SECRETOS. Corre deploy/crear-secretos.sh" >&2; exit 1; }
[ -z "$(git status --porcelain)" ] || { echo "Hay cambios sin commit." >&2; exit 1; }
export RELEASE="${RELEASE:-$(git rev-parse --short HEAD)}"
ANTERIOR="$(cat "$PUBLICADO" 2>/dev/null || true)"
compose() { docker compose --env-file "$SECRETOS" -f deploy/compose.yml "$@"; }

if [ "${1:-}" != "--sin-construir" ]; then compose build; fi
for imagen in tracking-site-web tracking-site-ops; do
  docker image inspect "$imagen:$RELEASE" >/dev/null 2>&1 || { echo "No existe la imagen $imagen:$RELEASE" >&2; exit 1; }
done
if [ -n "$(compose ps -q postgres 2>/dev/null)" ]; then deploy/respaldar.sh; fi

if ! compose up -d --no-build --wait tracking-web; then
  echo "La versión $RELEASE no arrancó." >&2
  if [ -n "$ANTERIOR" ] && [ "$ANTERIOR" != "$RELEASE" ]; then
    RELEASE="$ANTERIOR" compose up -d --no-build --no-deps --wait tracking-web && echo "Sigue publicada $ANTERIOR." >&2
  fi
  exit 1
fi
compose up -d --no-build --no-deps demo

ORIGEN="$(grep '^APP_URL=' "$SECRETOS" | cut -d= -f2-)"
(
  # El mismo candado que usan los otros proyectos al tocar este Caddy.
  exec 9>"$RUTAS/deploy.lock"
  flock -w 120 9 || { echo "Otro proyecto está publicando; intenta en un rato." >&2; exit 1; }
  VIEJA="$(mktemp)"
  EXISTIA=0
  if [ -e "$RUTA" ]; then EXISTIA=1; cp "$RUTA" "$VIEJA"; fi
  deshacer() {
    if [ "$EXISTIA" = 1 ]; then cat "$VIEJA" > "$RUTA"; else rm -f "$HOME/guerrero-caddy-routes/tracking-site.caddy"; fi
    rm -f "$VIEJA"
    echo "La ruta de Caddy no se aplicó; quedó como estaba." >&2
  }
  trap deshacer EXIT
  umask 077
  sed -e "s|__HOST__|${ORIGEN#https://}|" deploy/tracking-site.caddy > "$RUTA"
  # Si la configuración completa no es válida, no se recarga y los otros sitios ni se enteran.
  docker exec "$CADDY" caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null 2>&1
  docker exec "$CADDY" caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile
  trap - EXIT
  rm -f "$VIEJA"
)
echo "$RELEASE" > "$PUBLICADO"

# Conserva solo la versión publicada y la anterior. Al publicar otra vez la misma, la anterior es la más reciente de las otras.
OTRA="$ANTERIOR"
if [ -z "$OTRA" ] || [ "$OTRA" = "$RELEASE" ]; then
  OTRA="$(docker images tracking-site-web --format '{{.Tag}}' | grep -vxF "$RELEASE" | head -1 || true)"
fi
for imagen in tracking-site-web tracking-site-ops; do
  docker images "$imagen" --format '{{.Tag}}' | grep -vxE "$RELEASE|$OTRA" | xargs -r -I{} docker rmi "$imagen:{}" >/dev/null || true
done
# La caché de compilación es de todo el VPS y crece con cada publicación. Mismo límite que usa Guerrero.
docker builder prune -f --keep-storage 10GB >/dev/null || echo "No se pudo limpiar la caché de compilación" >&2

# Respaldo diario a las 3:40 de Honduras (9:40 UTC).
TAREA="40 9 * * * $PWD/deploy/respaldar.sh >> $HOME/tracking-site/respaldos.log 2>&1"
{ crontab -l 2>/dev/null | grep -vF "$PWD/deploy/respaldar.sh" || true; echo "$TAREA"; } | crontab -
echo "Publicado $RELEASE en $ORIGEN"
