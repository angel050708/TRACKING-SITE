#!/usr/bin/env bash
# Ejecuta un comando de esta carpeta en el VPS, en un contenedor con límites. La PC no corre nada pesado.
#   bash tools/vps.sh "pnpm check"
#   CARRIL=pantallas bash tools/vps.sh "..."   carpeta propia, para que dos worktrees no se pisen
#   TRAER="pnpm-lock.yaml prisma/migrations" bash tools/vps.sh "..."   copia esas rutas de vuelta
set -euo pipefail
RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
COMANDO="${1:?falta el comando}"
CARRIL="${CARRIL:-}"
[[ "$CARRIL" =~ ^[a-z0-9]*$ ]] || { echo "CARRIL solo lleva letras y números" >&2; exit 2; }
PRUEBAS="tracking-site/pruebas${CARRIL:+-$CARRIL}"
VPS=(ssh -o BatchMode=yes guerrero-vps)

tar -C "$RAIZ" -czf - --exclude=node_modules --exclude=./.next --exclude=./movil/android --exclude=./.git --exclude=./.data \
  --exclude=./src/generated --exclude='./CLAUDE-SECURITY-*' --exclude=./.env . |
  "${VPS[@]}" "mkdir -p ~/$PRUEBAS ~/tracking-site/cache && cd ~/$PRUEBAS && find . -mindepth 1 -maxdepth 1 ! -name node_modules ! -name .next -exec rm -rf -- {} + && tar -xzf -"

COMANDO64="$(printf '%s' "$COMANDO" | base64 -w0)"
"${VPS[@]}" "COMANDO64=$COMANDO64 PRUEBAS=$PRUEBAS bash -s" <<'REMOTO'
set -euo pipefail
exec 9>"$HOME/tracking-site/candado"
flock -w 900 9 || { echo "Hay otra corrida en curso"; exit 1; }
PG=tracking-pruebas-pg
docker network inspect tracking-pruebas >/dev/null 2>&1 || docker network create tracking-pruebas >/dev/null
docker run -d --rm --name "$PG" --network tracking-pruebas --memory 384m --cpus 1 --tmpfs /var/lib/postgresql \
  -e POSTGRES_USER=tracking -e POSTGRES_DB=tracking_test -e POSTGRES_HOST_AUTH_METHOD=trust postgres:18 >/dev/null
trap 'docker stop "$PG" >/dev/null' EXIT
until docker exec "$PG" pg_isready -q -h 127.0.0.1 -U tracking -d tracking_test; do sleep 1; done
docker run --rm --init --network tracking-pruebas --memory 3g --cpus 2 --user "$(id -u):$(id -g)" -w /app \
  -v "$HOME/$PRUEBAS:/app" -v "$HOME/tracking-site/cache:/cache" \
  -e HOME=/cache/home -e pnpm_config_store_dir=/cache/pnpm -e CI=true -e NEXT_TELEMETRY_DISABLED=1 -e NEXT_BUILD_CPUS=2 \
  -e TEST_PG=tracking@tracking-pruebas-pg:5432 -e COMANDO64="$COMANDO64" node:24-trixie-slim bash -c '
    export PATH=/cache/herramientas/node_modules/.bin:$PATH
    command -v pnpm >/dev/null || npm install --silent --prefix /cache/herramientas pnpm@11.20.0
    cp .env.example .env
    { pnpm install --frozen-lockfile && pnpm exec prisma generate; } >/tmp/instalar.log 2>&1 ||
      { tail -30 /tmp/instalar.log; exit 1; }
    eval "$(printf %s "$COMANDO64" | base64 -d)"'
REMOTO

if [ -n "${TRAER:-}" ]; then
  # shellcheck disable=SC2086
  "${VPS[@]}" "cd ~/$PRUEBAS && tar -czf - $TRAER" | tar -xzf - -C "$RAIZ"
fi
