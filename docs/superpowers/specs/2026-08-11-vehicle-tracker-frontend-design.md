# Vehicle Tracking System — Frontend Design Spec

**Fecha:** 2026-08-11
**Alcance:** Frontend completo (v1), sin backend real
**Estado:** Aprobado para planificación

---

## 1. Objetivo

Dashboard de seguimiento de flota en tiempo real. Muestra vehículos moviéndose en un mapa, permite seleccionarlos, revisar su historial de ruta, definir zonas de geofencing y ver telemetría (velocidad, estado).

La v1 corre **100% en el frontend** contra un simulador de datos local. Ese simulador implementa el mismo contrato que implementará un WebSocket real más adelante, así que migrar a backend no requiere tocar componentes ni estado.

### Fuera de alcance (fases futuras)

- Backend real (Express + Socket.io + persistencia)
- Autenticación / multi-usuario
- Vinculación de dispositivo físico (pairing de un rastreador GPS a una cuenta)

El modelo de datos incluye `deviceId` desde ahora, para que agregar pairing después no obligue a migrar tipos.

---

## 2. Stack

| Capa | Elección | Razón |
|---|---|---|
| Framework | Next.js 14+ (App Router) + TypeScript | Estructura de proyecto, convenciones, React de base |
| Mapa | Leaflet.js + leaflet-draw | Gratis, sin API key, sin límite de uso |
| Tiles | CARTO Positron (light) | Basemap neutro y gratuito; deja respirar los marcadores |
| Estado | Redux Toolkit + reselect | Elegido explícitamente para aprenderlo; RTK Query no se usa en v1 |
| Estilos | TailwindCSS | Velocidad de iteración |
| Charts | Recharts | Componentes React nativos |
| Iconos | @phosphor-icons/react | Sin emojis, `weight="regular"` global |
| Tests | Vitest + React Testing Library | Rápido con Vite/Next |

### Restricción crítica de Next.js

Leaflet accede a `window` y `document` en import time. **No puede renderizarse en el servidor.**

```tsx
const MapCanvas = dynamic(() => import('./MapCanvas'), {
  ssr: false,
  loading: () => <MapSkeleton />,
});
```

Todo componente que toque Leaflet lleva `"use client"` y se carga vía `dynamic` con `ssr: false`.

---

## 3. Arquitectura

### 3.1 Estructura de archivos

```
app/
  layout.tsx                  # fuentes, <Providers>
  providers.tsx               # "use client" — Redux <Provider>
  page.tsx                    # Server Component; renderiza <DashboardShell/>
  globals.css                 # tokens CSS (@theme de Tailwind)

components/
  shell/
    DashboardShell.tsx        # grid sidebar + map, orquesta layout
    Sidebar.tsx               # contenedor izquierda
    AlertToaster.tsx          # avisos de geofence
  map/
    MapView.tsx               # wrapper: dynamic import, skeleton
    MapCanvas.tsx             # "use client" — instancia Leaflet, expone ref
    useVehicleMarkers.ts      # hook imperativo: crea/actualiza/borra markers
    useRoutePolyline.ts       # hook: dibuja historial como polyline
    GeofenceDrawLayer.tsx     # leaflet-draw, crear/editar zonas
    markerIcon.ts             # divIcon custom por estado + rotación heading
  fleet/
    VehicleList.tsx           # lista virtualizada, divide-y (sin cards)
    VehicleListItem.tsx       # memoizado, suscrito solo a su vehículo
    FleetFilters.tsx          # búsqueda + filtro por estado
    StatusDot.tsx             # punto de estado con icono (no solo color)
  telemetry/
    TelemetryPanel.tsx        # panel del vehículo seleccionado
    SpeedChart.tsx            # Recharts, velocidad en el tiempo
    VehicleStats.tsx          # métricas en mono
  playback/
    PlaybackControls.tsx      # play/pause/scrub/velocidad
  geofence/
    GeofencePanel.tsx         # lista de zonas, crear/borrar
  ui/
    Button.tsx  Input.tsx  Skeleton.tsx  EmptyState.tsx  ErrorState.tsx

lib/
  data/
    types.ts                  # Vehicle, Position, GeofenceZone, GeofenceEvent
    dataSource.ts             # interfaz TrackerDataSource (el contrato)
    mockDataSource.ts         # simulador: mueve vehículos por waypoints
    createDataSource.ts       # factory: elige mock vs socket según env
    fixtures.ts               # flota inicial + rutas base
  geo/
    haversine.ts              # distancia entre 2 coords
    pointInPolygon.ts         # ray casting
    checkGeofence.ts          # combina ambos, devuelve dentro/fuera
    bearing.ts                # heading entre 2 puntos

store/
  index.ts                    # configureStore + listenerMiddleware
  hooks.ts                    # useAppDispatch / useAppSelector tipados
  vehiclesSlice.ts
  historySlice.ts
  geofencesSlice.ts
  uiSlice.ts
  selectors.ts                # createSelector memoizados
  geofenceListener.ts         # middleware: detecta breach al mover vehículo
  dataSourceMiddleware.ts     # conecta TrackerDataSource → dispatch
```

**Principio de decomposición:** cada archivo tiene una responsabilidad. Los hooks de mapa (`useVehicleMarkers`) están separados del componente porque contienen lógica imperativa de Leaflet que no debe mezclarse con JSX.

### 3.2 El contrato de datos

`lib/data/dataSource.ts` es la pieza central del diseño. Define qué puede pedir el frontend, sin decir de dónde viene.

```ts
export type Unsubscribe = () => void;

export interface TrackerDataSource {
  connect(): void;
  disconnect(): void;
  onSnapshot(cb: (vehicles: Vehicle[]) => void): Unsubscribe;
  onPositionUpdate(cb: (u: PositionUpdate) => void): Unsubscribe;
  getHistory(vehicleId: string, fromTs: number, toTs: number): Promise<Position[]>;
}
```

`MockDataSource` lo implementa con `setInterval`. Más adelante `SocketDataSource` lo implementa con Socket.io. **Ningún componente ni slice importa el mock directamente** — todos pasan por `createDataSource()`.

### 3.3 Flujo de datos

```
MockDataSource (tick cada 1000ms)
      │  emite PositionUpdate
      ▼
dataSourceMiddleware  ──dispatch──►  vehiclesSlice.positionUpdated
                                            │
                    ┌───────────────────────┼───────────────────────┐
                    ▼                       ▼                       ▼
          geofenceListener          historySlice              selectors
      (checkGeofence → breach)   (ring buffer 500 pts)     (memoizados)
                    │                                              │
                    ▼                                              ▼
          geofencesSlice.breached                    useVehicleMarkers (imperativo)
                    │                                     marker.setLatLng()
                    ▼
              AlertToaster
```

### 3.4 La decisión de performance más importante

Los marcadores **no** son componentes React que se re-renderizan cada segundo. Con 30 vehículos actualizando a 1 Hz, eso serían 30 re-renders por segundo y la UI se traba.

En cambio:

- React solo maneja **creación y destrucción** de marcadores (cuando cambia `allIds`).
- Las **actualizaciones de posición** se aplican imperativamente vía `marker.setLatLng()` dentro de `useVehicleMarkers`, suscrito directo al store con `store.subscribe()`.
- El movimiento suave viene de una transición CSS en el `transform` del marcador, con duración igual al intervalo de tick y `linear` (movimiento constante, según el framework de animación).

La lista lateral usa el mismo principio: cada `VehicleListItem` está memoizado y se suscribe solo a su propio vehículo, así mover el vehículo A no re-renderiza los otros 29.

### 3.5 Tipos base

```ts
export type VehicleStatus = 'moving' | 'idle' | 'offline' | 'alert';

export interface Position {
  lat: number;
  lng: number;
  speedKmh: number;
  headingDeg: number;   // 0 = norte, sentido horario
  timestamp: number;    // epoch ms
}

export interface Vehicle {
  id: string;
  deviceId: string;     // preparado para pairing futuro
  label: string;
  plate: string;
  driver: string;
  status: VehicleStatus;
  position: Position;
}

export interface PositionUpdate {
  vehicleId: string;
  position: Position;
  status: VehicleStatus;
}

export type GeofenceShape =
  | { type: 'circle'; center: [number, number]; radiusM: number }
  | { type: 'polygon'; points: [number, number][] };

export interface GeofenceZone {
  id: string;
  name: string;
  vehicleId: string | null;   // null = aplica a toda la flota
  shape: GeofenceShape;
}

export interface GeofenceEvent {
  id: string;
  vehicleId: string;
  zoneId: string;
  type: 'enter' | 'exit';
  timestamp: number;
}
```

### 3.6 Forma del estado

```ts
vehicles: {
  byId: Record<string, Vehicle>;
  allIds: string[];
  selectedId: string | null;
  connection: 'idle' | 'connecting' | 'live' | 'error';
}

history: {
  byVehicleId: Record<string, Position[]>;   // ring buffer, máx 500
  playback: {
    vehicleId: string | null;
    isPlaying: boolean;
    cursorIndex: number;
    speedMultiplier: 1 | 2 | 4;
  };
}

geofences: {
  zonesById: Record<string, GeofenceZone>;
  zoneIds: string[];
  events: GeofenceEvent[];       // máx 50, más reciente primero
  insideMap: Record<string, Record<string, boolean>>;  // vehicleId → zoneId → dentro
  drawingMode: boolean;
}

ui: {
  sidebarCollapsed: boolean;
  activePanel: 'telemetry' | 'geofences' | null;
  filters: { search: string; status: VehicleStatus | 'all' };
}
```

`insideMap` es necesario: la detección de breach compara el estado anterior contra el actual. Sin él no se distingue "está afuera" de "acaba de salir".

### 3.7 Manejo de errores

| Situación | Comportamiento |
|---|---|
| Tiles del mapa no cargan | Mapa muestra fondo tintado + aviso discreto; la app sigue funcionando |
| `getHistory` falla | `ErrorState` inline en el panel de playback, con botón de reintentar |
| Fuente de datos desconectada | Badge de conexión pasa a `error`; marcadores se atenúan a 60% opacidad; sin modal |
| Vehículo sin historial aún | `EmptyState`: "Sin recorrido registrado todavía" |
| Polígono de geofence inválido (<3 puntos) | leaflet-draw lo rechaza; aviso inline en el panel |

Ningún error abre un modal. Los modales se reservan para acciones destructivas confirmadas.

---

## 4. Sistema de diseño

### 4.1 Registro y escena

**Registro:** product (el diseño sirve al producto, no es el producto).

**Frase de escena:** *un despachador vigilando 20 vehículos desde un monitor de 24 pulgadas en una oficina con ventanas, durante un turno de 8 horas, alternando la vista entre el mapa y la lista.*

Esa frase fuerza **tema claro**. Oficina con luz de día, sesiones largas, y los tiles del mapa son claros — un chrome oscuro alrededor de un mapa claro produce contraste agresivo que cansa en 8 horas.

### 4.2 Chequeo anti-reflejo

- **Primer orden:** "tracking de flota → dashboard azul oscuro con acentos neón". Rechazado.
- **Segundo orden:** "tracking que no es azul-oscuro → terminal monoespaciado industrial". También rechazado.
- **Dirección elegida:** neutros cálidos en tema claro, con un único acento **arcilla-rosa** reservado para selección. Se lee como instrumento de trabajo bien hecho, no como producto SaaS de plantilla.

### 4.3 Color (OKLCH)

Nunca `#000` ni `#fff`. Todos los neutros están tintados hacia el matiz cálido del acento.

```css
:root {
  /* superficies */
  --bg:            oklch(0.985 0.004 60);
  --surface:       oklch(0.968 0.005 60);
  --surface-sunk:  oklch(0.945 0.006 60);
  --border:        oklch(0.900 0.008 60);
  --border-strong: oklch(0.820 0.010 60);

  /* texto */
  --text:          oklch(0.250 0.012 45);
  --text-muted:    oklch(0.520 0.010 50);
  --text-faint:    oklch(0.650 0.008 55);

  /* acento — SOLO selección e interacción primaria */
  --accent:        oklch(0.550 0.150 20);
  --accent-hover:  oklch(0.500 0.155 20);
  --accent-weak:   oklch(0.940 0.030 20);

  /* estado — solo en indicadores, nunca como fondo de sección */
  --status-moving:  oklch(0.620 0.120 155);
  --status-idle:    oklch(0.680 0.020 60);
  --status-offline: oklch(0.780 0.010 60);
  --status-alert:   oklch(0.680 0.160 65);
}
```

**Estrategia de color:** restrained. Acento ≤10% de la superficie. Los colores de estado son datos funcionales, no decoración.

**Regla de accesibilidad:** el estado nunca se comunica solo por color. Cada `StatusDot` lleva forma distinta además de color (círculo lleno = moving, círculo hueco = idle, guion = offline, triángulo = alert) y `aria-label` con el texto.

### 4.4 Tipografía

| Rol | Fuente | Uso |
|---|---|---|
| UI / display | Geist | Todo el texto de interfaz |
| Numérico | Geist Mono | Coordenadas, velocidad, timestamps, IDs, distancias |

Ambas vía `next/font/google`. **Inter está prohibida.** Serif prohibida en dashboard.

Todo número que el usuario pueda comparar visualmente va en mono con `tabular-nums`, para que las columnas no bailen al actualizarse.

**Escala** (ratio ≥1.25 entre pasos):

```
display  32px / 1.05 / tracking -0.02em / 600
title    22px / 1.2  / tracking -0.015em / 600
heading  17px / 1.3  / 600
body     14px / 1.5  / 400
label    12px / 1.4  / 500 / tracking 0.02em / uppercase
mono-lg  15px / 1.3  / 500 / tabular-nums
mono-sm  12px / 1.4  / 500 / tabular-nums
```

Línea de texto tope 65ch en cualquier bloque de prosa.

### 4.5 Layout

```
┌──────────────────────────────────────────────────────┐
│ topbar 52px — logo | badge conexión | contador flota │
├──────────────┬───────────────────────────────────────┤
│ sidebar      │                                       │
│ 320px        │            MAPA (flex-1)              │
│              │                                       │
│ filtros      │   ┌─ controles zoom (arriba der)      │
│ ────────     │   └─ playback (abajo centro, si hay   │
│ lista        │      vehículo seleccionado)           │
│ divide-y     │                                       │
│              │                                       │
│ ────────     │                                       │
│ telemetría   │                                       │
│ (si hay sel.)│                                       │
└──────────────┴───────────────────────────────────────┘
```

- Grid CSS, nunca cálculos de porcentaje en flex.
- Altura completa con `min-h-[100dvh]`, nunca `h-screen`.
- **Sin cards en la lista de vehículos.** Se usa `divide-y` con separadores de 1px. Las cards solo aparecen donde la elevación comunica jerarquía real: el toaster de alertas y el panel flotante de playback.
- Prohibida la grilla de 3 cards iguales.
- El espaciado varía por zona: filtros `p-4`, ítems de lista `px-4 py-3`, panel de telemetría `p-5`. Padding uniforme en todo es monotonía.

**Responsive:** por debajo de `md` (768px) el sidebar colapsa a un drawer inferior arrastrable. El mapa ocupa toda la pantalla. Los targets táctiles crecen a mínimo 44×44px.

### 4.6 Movimiento

Tokens:

```css
--ease-out:    cubic-bezier(0.23, 1, 0.32, 1);
--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);
```

Decisiones por elemento, según frecuencia de uso:

| Elemento | Frecuencia | Decisión | Duración / easing |
|---|---|---|---|
| Marcador moviéndose | continua | Sí — la animación *es* el dato | 1000ms `linear` (igual al tick) |
| Mapa centrando en vehículo | ocasional | `flyTo` de Leaflet | 600ms |
| Hover en ítem de lista | decenas/día | Solo cambio de fondo, sin transform | 120ms `ease` |
| Press en botón | frecuente | `scale(0.97)` en `:active` | 140ms `--ease-out` |
| Panel de telemetría entrando | ocasional | opacity + `translateY(6px)` | 200ms `--ease-out` |
| Toast de geofence | raro | entra desde abajo, sale más rápido | in 260ms / out 160ms |
| Atajo de teclado | 100+/día | **Sin animación** | — |
| Carga inicial de la lista | primera vez | stagger 40ms entre ítems | 220ms `--ease-out` |

Reglas duras:

- Solo se animan `transform` y `opacity`. Nunca `width`, `height`, `top`, `left`, `padding`.
- Nunca `transition: all`.
- Nunca `ease-in` en UI (arranca lento, se siente pesado).
- Nunca entrar desde `scale(0)` — mínimo `scale(0.95)` con `opacity: 0`.
- Hover detrás de `@media (hover: hover) and (pointer: fine)`.
- `prefers-reduced-motion: reduce` → se quitan transforms, se conservan fades. El marcador salta en vez de interpolar.

### 4.7 Prohibiciones absolutas

Si el código está por producir cualquiera de estas, se reescribe el elemento:

- Bordes laterales de color (`border-left` >1px como acento)
- Texto con gradiente (`background-clip: text`)
- Glassmorphism decorativo
- La plantilla "número gigante + label chico + stats de apoyo"
- Grillas de cards idénticas
- Modal como primera opción
- Emojis en cualquier parte del código o la UI
- Morado / azul-neón AI
- `#000000` o `#ffffff`
- Cursores personalizados
- Nombres genéricos ("John Doe", "Acme") — los datos mock usan nombres realistas y números orgánicos (`47.2 km/h`, no `50 km/h`)

### 4.8 Estados obligatorios

Cada superficie que carga datos implementa los cuatro:

| Estado | Tratamiento |
|---|---|
| Loading | Skeleton con la forma del contenido real. Nunca spinner circular genérico |
| Empty | Composición con icono Phosphor + una línea que dice cómo llenarlo |
| Error | Inline, cerca del problema, con acción de reintento |
| Success | El estado normal |

---

## 5. Accesibilidad

Checklist verificable, en orden de prioridad:

1. Contraste ≥4.5:1 en texto normal, ≥3:1 en texto grande. Los tokens de arriba ya cumplen contra `--bg`.
2. Anillo de foco visible de 2px en todo elemento interactivo. Nunca `outline: none` sin reemplazo.
3. La lista de vehículos es navegable por teclado: flechas mueven la selección, Enter centra el mapa, Escape deselecciona.
4. Los marcadores del mapa son botones con `aria-label` que incluye label, estado y velocidad.
5. Los eventos de geofence se anuncian en una región `aria-live="polite"`.
6. Estado nunca por color solo (ver 4.3).
7. Targets táctiles ≥44×44px en móvil.
8. `prefers-reduced-motion` respetado.
9. Jerarquía de headings secuencial, sin saltos.

---

## 6. Testing

| Qué | Cómo |
|---|---|
| `haversine`, `pointInPolygon`, `bearing` | Vitest, casos conocidos (distancias reales verificables) |
| `checkGeofence` | Vitest, tabla de casos dentro/fuera/borde |
| Reducers de slices | Vitest, dispatch directo sobre estado inicial |
| Selectores memoizados | Vitest, verificar que no recalculan con input igual |
| `MockDataSource` | Vitest con timers falsos, verificar cadencia y forma del payload |
| Componentes | React Testing Library: render, estados vacío/error, navegación por teclado |
| Ring buffer de historial | Vitest, verificar tope de 500 y descarte del más viejo |

Los tests se escriben antes de la implementación en cada tarea del plan.

---

## 7. Riesgos conocidos

| Riesgo | Mitigación |
|---|---|
| Leaflet rompe el build de Next por SSR | `dynamic` con `ssr: false` en todo componente de mapa; verificado en Sprint 2 |
| Icono default de Leaflet roto con bundlers | Se usa `divIcon` custom desde el inicio, evitando el problema |
| Re-renders a 1 Hz trabando la UI | Actualización imperativa de marcadores + memoización de ítems (sección 3.4) |
| Memoria creciendo sin límite | Ring buffer de 500 puntos por vehículo, 50 eventos de geofence |
| leaflet-draw sin tipos de TypeScript | Instalar `@types/leaflet-draw`; si falta algo, declarar módulo local |
| Redux Toolkit con estado que cambia rápido | Selectores memoizados con `createSelector`; nunca crear objetos nuevos en el selector |

---

## 8. Camino a producción (fases futuras)

1. **Backend real:** implementar `SocketDataSource` contra Express + Socket.io. Cambia una línea en `createDataSource()`.
2. **Persistencia:** el historial pasa de ring buffer en memoria a consulta al servidor vía `getHistory`, que ya existe en el contrato.
3. **Auth + pairing:** login, y una pantalla donde el usuario ingresa el `deviceId` de su rastreador. El campo ya existe en el tipo `Vehicle`.
4. **Hardware:** un ESP32 con módulo GPS que hace POST al backend. No afecta al frontend.
