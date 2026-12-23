# Plan de construcción v2

Cuatro carriles en paralelo sobre una base común. Cada carril es dueño de sus archivos; nadie edita los de otro.

## Base (hecha)

Proyecto, esquema y migración, sesión y permisos, componentes de interfaz, franja de carretera, mapa base, conexión en vivo del navegador, contratos.

## Contratos entre carriles

| Contrato                                                                            | Dónde                              | Lo implementa | Lo usa  |
| ----------------------------------------------------------------------------------- | ---------------------------------- | ------------- | ------- |
| Formas de datos (`LiveVehicle`, `DayHistory`, `LiveEvent`...)                       | `src/modules/tracking/types.ts`    | Base          | Todos   |
| `getLiveFleet(): Promise<LiveVehicle[]>`                                            | `src/modules/tracking/queries.ts`  | A             | C       |
| `getDayHistory(vehicleId, day): Promise<DayHistory \| null>`                        | `src/modules/tracking/queries.ts`  | A             | C       |
| `getDayStrips(vehicleIds, day): Promise<Record<string, DayStripData>>`              | `src/modules/tracking/queries.ts`  | A             | D       |
| `GET /api/live` (SSE, mensajes `LiveEvent`)                                         | `src/app/api/live/route.ts`        | A             | C       |
| `publishFleetChanged()`                                                             | `src/modules/tracking/live-bus.ts` | Base          | B, D    |
| `listGeofences({ onlyActive })`                                                     | `src/modules/geofences/queries.ts` | Base          | A, C, D |
| `toAlertView`, `alertInclude`, `countPendingAlerts()`                               | `src/modules/alerts/queries.ts`    | Base          | A, D    |
| `listVehicleOptions(): Promise<{ id, name, plate }[]>` (sin archivados, por nombre) | `src/modules/fleet/queries.ts`     | B             | C, D    |
| `hashDeviceToken` = `hashToken` de `platform/auth/token` sobre `Device.tokenHash`   | esquema                            | B escribe     | A lee   |

### API para dispositivos

`POST /api/v1/positions`, cabecera `Authorization: Bearer <token>`:

```json
{
  "positions": [
    {
      "lat": 14.08,
      "lng": -87.19,
      "recordedAt": 1797890000000,
      "speedKmh": 42,
      "heading": 90,
      "accuracyM": 8,
      "battery": 71
    }
  ]
}
```

De 1 a 500 posiciones. `recordedAt` en milisegundos o ISO 8601. Obligatorios: `lat`, `lng`, `recordedAt`; si falta la velocidad se calcula con la posición anterior. Responde `200 { "accepted": n, "ignored": n }`, `400` datos inválidos, `401` token desconocido o revocado.

`POST /api/v1/pair` con `{ "code": "ABCD2345" }` responde `200 { "token", "vehicle": { "name", "plate" } }`, `404` código inválido o vencido, `429` demasiados intentos.

## Carril A: motor de rastreo (backend y tiempo real)

Dueño de: `src/modules/tracking/**`, `src/app/api/live/**`, `src/app/api/v1/positions/**`, `src/instrumentation.ts`, `prisma/seed.ts`, `prisma/seed-data/**`, `scripts/simulator.ts`, `tests/integration/tracking*`.

1. `domain/engine.ts`: función pura que recibe estado, posición, vehículo, geocercas y presencias, y devuelve el estado nuevo y los efectos. Cubre todas las reglas de `diseno.md`.
2. `service.ts`: ingesta por lote en una transacción que bloquea la fila del vehículo; publica en vivo después de confirmar.
3. Ruta de posiciones, flujo SSE con una sola conexión `LISTEN` por proceso y latido cada 25 s.
4. Consultas del contrato. Las posiciones se reducen en SQL.
5. Tarea cada 30 s: alertas sin señal, cierre de viajes abandonados y limpieza de historial, sesiones e intentos vencidos. Segura con varios procesos.
6. Semilla: 8 vehículos con conductores, 7 días de historial por calles reales, 3 geocercas y 2 usuarios. Simulador que envía por la API HTTP.

## Carril B: cuentas y flota (full stack)

Dueño de: `src/modules/identity/**`, `src/modules/fleet/**`, `src/app/(publico)/**`, `src/app/(panel)/flota/**`, `src/app/(panel)/usuarios/**`, `src/app/rastreador/**`, `src/app/api/v1/pair/**`, `src/components/tracker/**`, `tests/integration/identity*`, `tests/integration/fleet*`.

1. Ingreso con límite de intentos; usuarios (crear, editar, cambiar contraseña, desactivar) sin poder dejar el sistema sin administrador.
2. Vehículos y conductores: crear, editar, archivar.
3. Dispositivos: vincular teléfono (código de 8 caracteres de 60 minutos y QR), generar token para GPS físico, revocar.
4. Página `/rastreador` para el teléfono: vincular, iniciar, detener, cola sin conexión, pantalla encendida.

## Carril C: mapa en vivo y recorridos (frontend)

Dueño de: `src/components/map/**`, `src/components/live/**`, `src/components/layout/**`, `src/app/(panel)/page.tsx`, `src/app/(panel)/layout.tsx`, `src/app/(panel)/recorridos/**`.

1. Capa de vehículos en MapLibre con movimiento suave, selección y seguimiento.
2. Panel de flota: búsqueda, filtro por estado, detalle; hoja inferior en teléfono.
3. Avisos de alertas nuevas y estado de la conexión.
4. Recorridos: selector de vehículo y día, viajes, reproducción controlada por la franja de carretera.

## Carril D: geocercas, alertas y reportes (full stack)

Dueño de: `src/modules/geofences/**`, `src/modules/alerts/**`, `src/modules/reports/**`, `src/app/(panel)/geocercas/**`, `src/app/(panel)/alertas/**`, `src/app/(panel)/reportes/**`, `src/components/geofences/**`, `tests/integration/geofences*`, `tests/integration/alerts*`, `tests/integration/reports*`.

1. Geocercas: listar, dibujar círculo o polígono (Terra Draw), editar, activar, asignar vehículos, borrar.
2. Alertas: lista con filtros y páginas, atender una o todas.
3. Reportes: tabla por vehículo y rango con franja del día, totales y descarga CSV.

## Cierre

Integración, revisión de seguridad y de corrección, prueba en navegador de cada pantalla, compilación de producción.
