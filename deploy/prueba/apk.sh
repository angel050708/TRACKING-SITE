#!/usr/bin/env bash
# Compila y firma la app del conductor en el VPS. Se corre desde ~/tracking-prueba/app.
# La llave de firma nace aquí una sola vez. Si se pierde, los teléfonos tendrán que desinstalar para actualizar:
# guarda una copia de ~/tracking-prueba/firma fuera del VPS.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../.."
CASA="$HOME/tracking-prueba"
FIRMA="$CASA/firma"
IMAGEN=reactnativecommunity/react-native-android:v22.0
APP_HOST="$(grep '^APP_URL=https://' "$CASA/secretos.env" | cut -d/ -f3)"
VERSION="$(git rev-list --count HEAD)"

exec 9>"$HOME/tracking-site/candado"
flock -w 900 9 || { echo "Hay otra corrida pesada en curso" >&2; exit 1; }

mkdir -p "$CASA/apk" "$CASA/cache-apk" "$CASA/compilar"
if [ ! -e "$FIRMA/conductor.keystore" ]; then
  (
    umask 077
    mkdir -p "$FIRMA"
    openssl rand -hex 24 | tr -d '\n' > "$FIRMA/clave"
    docker run --rm --network none --user "$(id -u):$(id -g)" -v "$FIRMA:/firma" "$IMAGEN" \
      keytool -genkeypair -keystore /firma/conductor.keystore -storetype PKCS12 -alias conductor -keyalg RSA -keysize 4096 \
      -validity 10000 -dname "CN=Tracking Conductor, C=HN" -storepass:file /firma/clave
  )
fi

# Copia limpia, conservando node_modules para no descargar todo cada vez.
find "$CASA/compilar" -mindepth 1 -maxdepth 1 ! -name node_modules -exec rm -rf -- {} +
git archive HEAD:movil | tar -xf - -C "$CASA/compilar"

# Memoria acotada: el VPS lo comparten otros sitios y esto es lo más pesado que corre aquí.
docker run --rm --init --name tracking-prueba-apk --memory 3500m --memory-swap 5g --cpus 2 --cpu-shares 256 --pids-limit 2000 \
  --user "$(id -u):$(id -g)" -w /app -v "$CASA/compilar:/app" -v "$CASA/cache-apk:/cache" \
  -e HOME=/cache -e GRADLE_USER_HOME=/cache/gradle -e npm_config_cache=/cache/npm -e CI=1 -e NODE_ENV=production \
  -e EXPO_NO_TELEMETRY=1 -e CMAKE_BUILD_PARALLEL_LEVEL=2 -e NODE_OPTIONS=--max-old-space-size=1536 \
  -e APP_HOST="$APP_HOST" -e APP_VERSION_CODE="$VERSION" "$IMAGEN" bash -euo pipefail -c '
    npm ci --include=dev --no-audit --no-fund
    npx expo prebuild --platform android --no-install
    cd android
    ./gradlew assembleRelease --no-daemon --max-workers=2 --console=plain \
      -Dorg.gradle.jvmargs="-Xmx1800m -XX:MaxMetaspaceSize=768m" -Pkotlin.compiler.execution.strategy=in-process \
      -PreactNativeArchitectures=arm64-v8a,armeabi-v7a
    cp app/build/outputs/apk/release/app-release.apk /app/sin-firma.apk'

# La firma va aparte y sin red: el código de terceros que corre al compilar nunca ve la llave.
docker run --rm --network none --memory 1g --user "$(id -u):$(id -g)" -w /app -v "$CASA/compilar:/app" -v "$FIRMA:/firma:ro" \
  "$IMAGEN" bash -euo pipefail -c '
    APKSIGNER="$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)/apksigner"
    "$APKSIGNER" sign --ks /firma/conductor.keystore --ks-key-alias conductor --ks-pass file:/firma/clave \
      --out conductor.apk sin-firma.apk
    "$APKSIGNER" verify --print-certs conductor.apk > firma.txt'

HUELLA="$(grep -m1 -oiE 'SHA-256 digest: [0-9a-f]{64}' "$CASA/compilar/firma.txt" | tail -c 65 | tr -d '\n' | tr 'a-f' 'A-F' | sed 's/../&:/g; s/:$//')"
[ "${#HUELLA}" = 95 ] || { echo "No se pudo leer la huella de la firma" >&2; exit 1; }
printf '%s' "$HUELLA" > "$CASA/apk/huella"
# El contenedor del sitio lee como otro usuario. El APK es público; la carpeta no tiene nada más que ocultar.
install -m 644 "$CASA/compilar/conductor.apk" "$CASA/apk/conductor.apk.nuevo"
mv "$CASA/apk/conductor.apk.nuevo" "$CASA/apk/conductor.apk"
chmod 755 "$CASA/apk"
echo "La primera vez corre después deploy/prueba/publicar.sh, para que el sitio publique la huella de la firma."
echo "Compilado: versión $VERSION para $APP_HOST, $(du -h "$CASA/apk/conductor.apk" | cut -f1)"
