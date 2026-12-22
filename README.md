# Tracking Site

Panel web para rastrear una flota: mapa en vivo, recorridos por día, geocercas, alertas y reportes. El GPS puede ser el teléfono del conductor (sin instalar nada) o un equipo físico que envíe por HTTP.

## Probarlo en tu máquina

Necesitas Node 22.12 o superior, pnpm y PostgreSQL 18 instalado. El proyecto crea su propia base en `.data/`, en el puerto 5544; no toca otras bases que tengas.

```powershell
Copy-Item .env.example .env
```

```powershell
pnpm install
```

```powershell
pnpm db:start
```

```powershell
pnpm db:migrate
```

```powershell
pnpm db:seed
```

```powershell
pnpm dev
```

Abre <http://localhost:3320>. Las cuentas de prueba están en `.env` (`SEED_ADMIN_*` y `SEED_OPERATOR_*`).

Para ver los vehículos moverse, deja corriendo en otra terminal:

```powershell
pnpm sim
```

Al terminar, `pnpm db:stop` apaga la base.

## Usar un teléfono como GPS

1. En **Flota**, abre un vehículo y elige **Vincular teléfono**.
2. Escanea el código QR con el teléfono del conductor y toca **Iniciar**.

La página debe quedar abierta y con la pantalla encendida. El navegador solo entrega la ubicación por HTTPS (o en `localhost`), así que para usar teléfonos reales el sitio debe estar publicado con certificado.

## Conectar un GPS físico

En el vehículo elige **Generar token para GPS** y envía las posiciones a `POST /api/v1/positions`. El formato está en [docs/plan.md](docs/plan.md#api-para-dispositivos).

## Publicar

Un servidor con Node y PostgreSQL 18, detrás de un proxy con HTTPS. Variables: `DATABASE_URL`, `APP_URL` (con `https://`), `RETENTION_DAYS` y `TRUST_PROXY=1` si el proxy escribe `X-Forwarded-For`. Después: `pnpm install`, `pnpm db:migrate`, `pnpm build`, `pnpm start`. El proxy no debe guardar en búfer `/api/live`, que es la conexión en vivo.

## Comandos

| Comando                 | Qué hace                                               |
| ----------------------- | ------------------------------------------------------ |
| `pnpm check`            | Formato, lint, tipos y pruebas unitarias               |
| `pnpm test:integration` | Pruebas con PostgreSQL real (requiere `pnpm db:start`) |
| `pnpm sim`              | Simula la flota enviando por la API                    |

## Documentos

- [docs/diseno.md](docs/diseno.md): qué hace, reglas, decisiones y dirección visual.
- [docs/plan.md](docs/plan.md): cómo se dividió el trabajo y contratos entre partes.
- `docs/historial/`: diseño y plan originales de agosto de 2026.
