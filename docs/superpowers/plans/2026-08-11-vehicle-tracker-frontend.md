# Vehicle Tracking System — Plan de Implementación (Frontend)

> **Para trabajadores agénticos:** SUB-SKILL REQUERIDA: usar `superpowers:subagent-driven-development` (recomendado) o `superpowers:executing-plans` para implementar tarea por tarea. Los pasos usan checkbox (`- [ ]`) para seguimiento.

**Goal:** Construir un dashboard de seguimiento de flota en tiempo real, completo en frontend, que corre contra un simulador de datos local intercambiable por un WebSocket real sin refactorizar componentes.

**Architecture:** Next.js App Router con Leaflet aislado en client components cargados dinámicamente. Redux Toolkit mantiene el estado de flota, historial, geofences y UI. Un middleware conecta la fuente de datos (mock o socket) al store, y un listener middleware detecta salidas de zona. Los marcadores del mapa se actualizan imperativamente para evitar re-renders a 1 Hz.

**Tech Stack:** Next.js 14+, TypeScript, Redux Toolkit, Leaflet + leaflet-draw, TailwindCSS, Recharts, Phosphor Icons, Vitest + React Testing Library.

**Spec:** [docs/superpowers/specs/2026-08-11-vehicle-tracker-frontend-design.md](../specs/2026-08-11-vehicle-tracker-frontend-design.md)

## Global Constraints

- Next.js 14 o superior, App Router. TypeScript en modo `strict`.
- Todo componente que importe Leaflet lleva `"use client"` y se carga vía `next/dynamic` con `ssr: false`.
- Tailwind v4. Verificar `package.json` antes de usar sintaxis de versión.
- Colores exclusivamente desde los tokens CSS OKLCH del spec. Prohibido `#000000` y `#ffffff`.
- Fuentes: Geist y Geist Mono vía `next/font/google`. Inter prohibida. Serif prohibida.
- Iconos: `@phosphor-icons/react` únicamente. Emojis prohibidos en código, markup y alt text.
- Solo se animan `transform` y `opacity`. Nunca `transition: all`. Nunca `ease-in` en UI.
- Alturas completas con `min-h-[100dvh]`, nunca `h-screen`.
- Ningún componente importa `mockDataSource` directamente; todo pasa por `createDataSource()`.
- Todo número comparable se renderiza en Geist Mono con `tabular-nums`.
- Cada superficie que carga datos implementa loading, empty, error y success.
- Datos mock con nombres realistas y números orgánicos. Prohibido "John Doe", "Acme", `50%`, `99.99%`.
- Tests antes de la implementación en cada tarea.

---

## Sprint 0 — Andamiaje

**Goal:** Proyecto Next.js corriendo con tokens de diseño, fuentes y store vacío.

**Demo:** `npm run dev` muestra un shell con topbar, sidebar y área de mapa vacía, usando los colores y fuentes correctos. Redux DevTools muestra el store montado.

### Task 0.1: Scaffold del proyecto y dependencias

**Files:**
- Create: todo el árbol base vía `create-next-app`
- Modify: `package.json`, `tsconfig.json`

**Interfaces:**
- Produces: proyecto Next.js con TypeScript strict, Tailwind y alias `@/*`

- [ ] **Step 1: Crear el proyecto**

```bash
npx create-next-app@latest vehicle-tracker --typescript --tailwind --app --src-dir=false --import-alias "@/*" --eslint
```

Responder "No" a Turbopack si pregunta (Leaflet con Turbopack todavía da problemas de resolución de CSS).

- [ ] **Step 2: Instalar dependencias de runtime**

```bash
npm install @reduxjs/toolkit react-redux leaflet leaflet-draw recharts @phosphor-icons/react
```

- [ ] **Step 3: Instalar dependencias de desarrollo**

```bash
npm install -D @types/leaflet @types/leaflet-draw vitest @vitejs/plugin-react jsdom @testing-library/react @testing-library/jest-dom @testing-library/user-event
```

- [ ] **Step 4: Activar TypeScript strict**

En `tsconfig.json`, confirmar dentro de `compilerOptions`:

```json
{
  "strict": true,
  "noUncheckedIndexedAccess": true
}
```

- [ ] **Step 5: Configurar Vitest**

Crear `vitest.config.ts`:

```ts
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
    globals: true,
  },
  resolve: {
    alias: { '@': path.resolve(__dirname, '.') },
  },
});
```

Crear `vitest.setup.ts`:

```ts
import '@testing-library/jest-dom/vitest';
```

Agregar a `package.json` en `scripts`:

```json
"test": "vitest run",
"test:watch": "vitest"
```

- [ ] **Step 6: Verificar que todo arranca**

```bash
npm run dev
```

Esperado: página default de Next.js en `http://localhost:3000` sin errores de consola.

```bash
npm run test
```

Esperado: "No test files found" (aún no hay tests). Sin errores de configuración.

- [ ] **Step 7: Commit**

```bash
git init
git add -A
git commit -m "chore: scaffold Next.js project with TypeScript, Tailwind, Redux and Vitest"
```

---

### Task 0.2: Tokens de diseño y fuentes

**Files:**
- Modify: `app/globals.css`
- Modify: `app/layout.tsx`

**Interfaces:**
- Produces: variables CSS `--bg`, `--surface`, `--text`, `--accent`, `--status-*`, `--ease-out`, `--ease-in-out`; clases de fuente `font-sans` (Geist) y `font-mono` (Geist Mono)

- [ ] **Step 1: Escribir los tokens en globals.css**

Reemplazar el contenido de `app/globals.css`:

```css
@import "tailwindcss";

:root {
  --bg:            oklch(0.985 0.004 60);
  --surface:       oklch(0.968 0.005 60);
  --surface-sunk:  oklch(0.945 0.006 60);
  --border:        oklch(0.900 0.008 60);
  --border-strong: oklch(0.820 0.010 60);

  --text:          oklch(0.250 0.012 45);
  --text-muted:    oklch(0.520 0.010 50);
  --text-faint:    oklch(0.650 0.008 55);

  --accent:        oklch(0.550 0.150 20);
  --accent-hover:  oklch(0.500 0.155 20);
  --accent-weak:   oklch(0.940 0.030 20);

  --status-moving:  oklch(0.620 0.120 155);
  --status-idle:    oklch(0.680 0.020 60);
  --status-offline: oklch(0.780 0.010 60);
  --status-alert:   oklch(0.680 0.160 65);

  --ease-out:    cubic-bezier(0.23, 1, 0.32, 1);
  --ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);
}

@theme inline {
  --color-bg:            var(--bg);
  --color-surface:       var(--surface);
  --color-surface-sunk:  var(--surface-sunk);
  --color-border:        var(--border);
  --color-border-strong: var(--border-strong);
  --color-text:          var(--text);
  --color-text-muted:    var(--text-muted);
  --color-text-faint:    var(--text-faint);
  --color-accent:        var(--accent);
  --color-accent-hover:  var(--accent-hover);
  --color-accent-weak:   var(--accent-weak);
  --color-moving:        var(--status-moving);
  --color-idle:          var(--status-idle);
  --color-offline:       var(--status-offline);
  --color-alert:         var(--status-alert);
  --font-sans: var(--font-geist-sans);
  --font-mono: var(--font-geist-mono);
}

body {
  background: var(--bg);
  color: var(--text);
  font-family: var(--font-sans);
}

*:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}
```

- [ ] **Step 2: Cargar las fuentes en el layout**

Reemplazar `app/layout.tsx`:

```tsx
import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] });
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Rastreo de flota',
  description: 'Monitoreo de vehículos en tiempo real',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        {children}
      </body>
    </html>
  );
}
```

- [ ] **Step 3: Verificar los tokens en el navegador**

```bash
npm run dev
```

En DevTools, inspeccionar `body`: el fondo debe ser un blanco cálido (no `#ffffff`) y la fuente debe ser Geist.

- [ ] **Step 4: Commit**

```bash
git add app/globals.css app/layout.tsx
git commit -m "feat: add OKLCH design tokens and Geist font pair"
```

---

### Task 0.3: Store de Redux y providers

**Files:**
- Create: `store/index.ts`, `store/hooks.ts`, `store/uiSlice.ts`
- Create: `app/providers.tsx`
- Modify: `app/layout.tsx`
- Test: `store/uiSlice.test.ts`

**Interfaces:**
- Produces: `store`, `RootState`, `AppDispatch`, `useAppSelector`, `useAppDispatch`, `uiSlice` con acciones `sidebarToggled`, `searchChanged`, `statusFilterChanged`, `panelChanged`

- [ ] **Step 1: Escribir el test que falla**

Crear `store/uiSlice.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import uiReducer, { sidebarToggled, searchChanged, statusFilterChanged } from './uiSlice';

describe('uiSlice', () => {
  const initial = uiReducer(undefined, { type: '@@INIT' });

  it('starts with the sidebar expanded and no filters', () => {
    expect(initial.sidebarCollapsed).toBe(false);
    expect(initial.filters).toEqual({ search: '', status: 'all' });
  });

  it('toggles the sidebar', () => {
    const next = uiReducer(initial, sidebarToggled());
    expect(next.sidebarCollapsed).toBe(true);
  });

  it('stores the search term', () => {
    const next = uiReducer(initial, searchChanged('AB-4471'));
    expect(next.filters.search).toBe('AB-4471');
  });

  it('stores the status filter', () => {
    const next = uiReducer(initial, statusFilterChanged('moving'));
    expect(next.filters.status).toBe('moving');
  });
});
```

- [ ] **Step 2: Correr el test para confirmar que falla**

```bash
npm run test -- store/uiSlice.test.ts
```

Esperado: FAIL, "Cannot find module './uiSlice'".

- [ ] **Step 3: Implementar uiSlice**

Crear `store/uiSlice.ts`:

```ts
import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { VehicleStatus } from '@/lib/data/types';

export type ActivePanel = 'telemetry' | 'geofences' | null;

interface UiState {
  sidebarCollapsed: boolean;
  activePanel: ActivePanel;
  filters: { search: string; status: VehicleStatus | 'all' };
}

const initialState: UiState = {
  sidebarCollapsed: false,
  activePanel: 'telemetry',
  filters: { search: '', status: 'all' },
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    sidebarToggled(state) {
      state.sidebarCollapsed = !state.sidebarCollapsed;
    },
    searchChanged(state, action: PayloadAction<string>) {
      state.filters.search = action.payload;
    },
    statusFilterChanged(state, action: PayloadAction<VehicleStatus | 'all'>) {
      state.filters.status = action.payload;
    },
    panelChanged(state, action: PayloadAction<ActivePanel>) {
      state.activePanel = action.payload;
    },
  },
});

export const { sidebarToggled, searchChanged, statusFilterChanged, panelChanged } = uiSlice.actions;
export default uiSlice.reducer;
```

Este slice importa `VehicleStatus` de `@/lib/data/types`, que se crea en la Task 1.1. Para que este test corra ahora, crear `lib/data/types.ts` con solo esa línea; la Task 1.1 lo completa:

```ts
export type VehicleStatus = 'moving' | 'idle' | 'offline' | 'alert';
```

- [ ] **Step 4: Correr el test para confirmar que pasa**

```bash
npm run test -- store/uiSlice.test.ts
```

Esperado: PASS, 4 tests.

- [ ] **Step 5: Crear el store y los hooks tipados**

Crear `store/index.ts`:

```ts
import { configureStore } from '@reduxjs/toolkit';
import uiReducer from './uiSlice';

export const store = configureStore({
  reducer: {
    ui: uiReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
```

Crear `store/hooks.ts`:

```ts
import { useDispatch, useSelector } from 'react-redux';
import type { RootState, AppDispatch } from './index';

export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();
```

- [ ] **Step 6: Crear el Provider de cliente**

Crear `app/providers.tsx`:

```tsx
'use client';

import { Provider } from 'react-redux';
import { store } from '@/store';

export function Providers({ children }: { children: React.ReactNode }) {
  return <Provider store={store}>{children}</Provider>;
}
```

Envolver `children` en `app/layout.tsx`:

```tsx
<body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
  <Providers>{children}</Providers>
</body>
```

Recordar el import: `import { Providers } from './providers';`

- [ ] **Step 7: Verificar en el navegador**

```bash
npm run dev
```

Con la extensión Redux DevTools instalada, el store debe aparecer con la rama `ui`.

- [ ] **Step 8: Commit**

```bash
git add store app/providers.tsx app/layout.tsx lib/data/types.ts
git commit -m "feat: add Redux store, typed hooks and ui slice"
```

---

### Task 0.4: Shell del dashboard

**Files:**
- Create: `components/shell/DashboardShell.tsx`, `components/shell/Topbar.tsx`, `components/shell/Sidebar.tsx`
- Modify: `app/page.tsx`

**Interfaces:**
- Produces: `<DashboardShell />` con slots `sidebar` y `map`

- [ ] **Step 1: Crear el Topbar**

Crear `components/shell/Topbar.tsx`:

```tsx
export function Topbar() {
  return (
    <header className="flex h-13 shrink-0 items-center justify-between border-b border-border bg-surface px-5">
      <span className="text-[17px] font-semibold tracking-[-0.015em]">Rastreo de flota</span>
      <span className="font-mono text-xs tabular-nums text-text-muted">sin conexión</span>
    </header>
  );
}
```

`h-13` no existe en Tailwind por defecto; usar `h-[52px]`.

- [ ] **Step 2: Crear el Sidebar**

Crear `components/shell/Sidebar.tsx`:

```tsx
export function Sidebar({ children }: { children?: React.ReactNode }) {
  return (
    <aside className="flex w-80 shrink-0 flex-col overflow-hidden border-r border-border bg-surface">
      {children}
    </aside>
  );
}
```

- [ ] **Step 3: Crear el DashboardShell**

Crear `components/shell/DashboardShell.tsx`:

```tsx
import { Topbar } from './Topbar';
import { Sidebar } from './Sidebar';

interface DashboardShellProps {
  sidebar?: React.ReactNode;
  map?: React.ReactNode;
}

export function DashboardShell({ sidebar, map }: DashboardShellProps) {
  return (
    <div className="flex min-h-[100dvh] flex-col">
      <Topbar />
      <div className="flex min-h-0 flex-1">
        <Sidebar>{sidebar}</Sidebar>
        <main className="relative min-w-0 flex-1 bg-surface-sunk">{map}</main>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Montarlo en la página**

Reemplazar `app/page.tsx`:

```tsx
import { DashboardShell } from '@/components/shell/DashboardShell';

export default function Page() {
  return <DashboardShell />;
}
```

- [ ] **Step 5: Verificar el layout**

```bash
npm run dev
```

Esperado: topbar con borde inferior, sidebar de 320px a la izquierda con fondo ligeramente distinto al área principal, sin scroll horizontal, sin salto de layout al redimensionar.

- [ ] **Step 6: Commit**

```bash
git add components/shell app/page.tsx
git commit -m "feat: add dashboard shell with topbar and sidebar"
```

**Demo de Sprint 0:** Abrir `http://localhost:3000`. Se ve el shell con la paleta cálida y Geist. Redux DevTools muestra `ui`. `npm run test` pasa.

---

## Sprint 1 — Datos y estado

**Goal:** Simulador de flota alimentando el store, sin UI todavía.

**Demo:** Con Redux DevTools abierto, las acciones `positionUpdated` llegan cada segundo y las posiciones de los vehículos cambian.

### Task 1.1: Tipos del dominio

**Files:**
- Modify: `lib/data/types.ts`

**Interfaces:**
- Produces: `VehicleStatus`, `Position`, `Vehicle`, `PositionUpdate`, `GeofenceShape`, `GeofenceZone`, `GeofenceEvent`

- [ ] **Step 1: Escribir los tipos completos**

Reemplazar `lib/data/types.ts`:

```ts
export type VehicleStatus = 'moving' | 'idle' | 'offline' | 'alert';

export interface Position {
  lat: number;
  lng: number;
  speedKmh: number;
  headingDeg: number;
  timestamp: number;
}

export interface Vehicle {
  id: string;
  deviceId: string;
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
  vehicleId: string | null;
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

- [ ] **Step 2: Verificar que compila**

```bash
npx tsc --noEmit
```

Esperado: sin errores.

- [ ] **Step 3: Commit**

```bash
git add lib/data/types.ts
git commit -m "feat: define fleet domain types"
```

---

### Task 1.2: Utilidades geográficas

**Files:**
- Create: `lib/geo/haversine.ts`, `lib/geo/bearing.ts`, `lib/geo/pointInPolygon.ts`
- Test: `lib/geo/geo.test.ts`

**Interfaces:**
- Produces:
  - `haversineMeters(a: [number, number], b: [number, number]): number`
  - `bearingDegrees(from: [number, number], to: [number, number]): number`
  - `pointInPolygon(point: [number, number], polygon: [number, number][]): boolean`

- [ ] **Step 1: Escribir los tests que fallan**

Crear `lib/geo/geo.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { haversineMeters } from './haversine';
import { bearingDegrees } from './bearing';
import { pointInPolygon } from './pointInPolygon';

describe('haversineMeters', () => {
  it('returns zero for the same point', () => {
    expect(haversineMeters([19.4326, -99.1332], [19.4326, -99.1332])).toBe(0);
  });

  it('measures one degree of latitude as roughly 111 km', () => {
    const d = haversineMeters([0, 0], [1, 0]);
    expect(d).toBeGreaterThan(110_000);
    expect(d).toBeLessThan(112_000);
  });

  it('is symmetric', () => {
    const a: [number, number] = [19.4326, -99.1332];
    const b: [number, number] = [19.4500, -99.1400];
    expect(haversineMeters(a, b)).toBeCloseTo(haversineMeters(b, a), 6);
  });
});

describe('bearingDegrees', () => {
  it('returns 0 heading due north', () => {
    expect(bearingDegrees([0, 0], [1, 0])).toBeCloseTo(0, 1);
  });

  it('returns 90 heading due east', () => {
    expect(bearingDegrees([0, 0], [0, 1])).toBeCloseTo(90, 1);
  });

  it('always returns a value in [0, 360)', () => {
    const b = bearingDegrees([10, 10], [9, 9]);
    expect(b).toBeGreaterThanOrEqual(0);
    expect(b).toBeLessThan(360);
  });
});

describe('pointInPolygon', () => {
  const square: [number, number][] = [[0, 0], [0, 10], [10, 10], [10, 0]];

  it('detects a point inside', () => {
    expect(pointInPolygon([5, 5], square)).toBe(true);
  });

  it('detects a point outside', () => {
    expect(pointInPolygon([15, 5], square)).toBe(false);
  });

  it('rejects a degenerate polygon', () => {
    expect(pointInPolygon([1, 1], [[0, 0], [1, 1]])).toBe(false);
  });
});
```

- [ ] **Step 2: Correr los tests para confirmar que fallan**

```bash
npm run test -- lib/geo/geo.test.ts
```

Esperado: FAIL, módulos no encontrados.

- [ ] **Step 3: Implementar haversine**

Crear `lib/geo/haversine.ts`:

```ts
const EARTH_RADIUS_M = 6_371_000;

const toRad = (deg: number) => (deg * Math.PI) / 180;

export function haversineMeters(a: [number, number], b: [number, number]): number {
  const [lat1, lng1] = a;
  const [lat2, lng2] = b;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}
```

- [ ] **Step 4: Implementar bearing**

Crear `lib/geo/bearing.ts`:

```ts
const toRad = (deg: number) => (deg * Math.PI) / 180;
const toDeg = (rad: number) => (rad * 180) / Math.PI;

export function bearingDegrees(from: [number, number], to: [number, number]): number {
  const [lat1, lng1] = from;
  const [lat2, lng2] = to;
  const dLng = toRad(lng2 - lng1);
  const y = Math.sin(dLng) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(dLng);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}
```

- [ ] **Step 5: Implementar pointInPolygon**

Crear `lib/geo/pointInPolygon.ts`:

```ts
export function pointInPolygon(
  point: [number, number],
  polygon: [number, number][],
): boolean {
  if (polygon.length < 3) return false;

  const [x, y] = point;
  let inside = false;

  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const pi = polygon[i];
    const pj = polygon[j];
    if (!pi || !pj) continue;

    const [xi, yi] = pi;
    const [xj, yj] = pj;

    const intersects = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
    if (intersects) inside = !inside;
  }

  return inside;
}
```

- [ ] **Step 6: Correr los tests para confirmar que pasan**

```bash
npm run test -- lib/geo/geo.test.ts
```

Esperado: PASS, 9 tests.

- [ ] **Step 7: Commit**

```bash
git add lib/geo
git commit -m "feat: add haversine, bearing and point-in-polygon helpers"
```

---

### Task 1.3: Detección de geofence

**Files:**
- Create: `lib/geo/checkGeofence.ts`
- Test: `lib/geo/checkGeofence.test.ts`

**Interfaces:**
- Consumes: `haversineMeters`, `pointInPolygon`, `GeofenceShape`
- Produces: `isInsideZone(point: [number, number], shape: GeofenceShape): boolean`

- [ ] **Step 1: Escribir el test que falla**

Crear `lib/geo/checkGeofence.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { isInsideZone } from './checkGeofence';
import type { GeofenceShape } from '@/lib/data/types';

describe('isInsideZone', () => {
  const circle: GeofenceShape = {
    type: 'circle',
    center: [19.4326, -99.1332],
    radiusM: 1200,
  };

  const polygon: GeofenceShape = {
    type: 'polygon',
    points: [[19.40, -99.20], [19.40, -99.10], [19.50, -99.10], [19.50, -99.20]],
  };

  it('accepts a point at the circle centre', () => {
    expect(isInsideZone([19.4326, -99.1332], circle)).toBe(true);
  });

  it('rejects a point far outside the circle', () => {
    expect(isInsideZone([19.6000, -99.1332], circle)).toBe(false);
  });

  it('accepts a point inside the polygon', () => {
    expect(isInsideZone([19.4500, -99.1500], polygon)).toBe(true);
  });

  it('rejects a point outside the polygon', () => {
    expect(isInsideZone([19.6000, -99.1500], polygon)).toBe(false);
  });
});
```

- [ ] **Step 2: Correr el test para confirmar que falla**

```bash
npm run test -- lib/geo/checkGeofence.test.ts
```

Esperado: FAIL, "Cannot find module './checkGeofence'".

- [ ] **Step 3: Implementar isInsideZone**

Crear `lib/geo/checkGeofence.ts`:

```ts
import type { GeofenceShape } from '@/lib/data/types';
import { haversineMeters } from './haversine';
import { pointInPolygon } from './pointInPolygon';

export function isInsideZone(point: [number, number], shape: GeofenceShape): boolean {
  if (shape.type === 'circle') {
    return haversineMeters(point, shape.center) <= shape.radiusM;
  }
  return pointInPolygon(point, shape.points);
}
```

- [ ] **Step 4: Correr el test para confirmar que pasa**

```bash
npm run test -- lib/geo/checkGeofence.test.ts
```

Esperado: PASS, 4 tests.

- [ ] **Step 5: Commit**

```bash
git add lib/geo/checkGeofence.ts lib/geo/checkGeofence.test.ts
git commit -m "feat: add geofence containment check for circles and polygons"
```

---

### Task 1.4: Flota de prueba

**Files:**
- Create: `lib/data/fixtures.ts`

**Interfaces:**
- Produces: `INITIAL_FLEET: Vehicle[]`, `ROUTES: Record<string, [number, number][]>`

- [ ] **Step 1: Escribir los datos iniciales**

Crear `lib/data/fixtures.ts`. Los nombres son realistas y los números orgánicos, no redondos.

```ts
import type { Vehicle } from './types';

const now = () => Date.now();

export const INITIAL_FLEET: Vehicle[] = [
  {
    id: 'v-01', deviceId: 'TRK-7F2A91', label: 'Reparto Norte', plate: 'MDX-4471',
    driver: 'Rosalía Betancourt', status: 'moving',
    position: { lat: 19.4361, lng: -99.1421, speedKmh: 38.4, headingDeg: 71, timestamp: now() },
  },
  {
    id: 'v-02', deviceId: 'TRK-3B8C04', label: 'Reparto Centro', plate: 'JQP-2038',
    driver: 'Ignacio Vallejo', status: 'moving',
    position: { lat: 19.4278, lng: -99.1507, speedKmh: 22.7, headingDeg: 194, timestamp: now() },
  },
  {
    id: 'v-03', deviceId: 'TRK-D14E60', label: 'Carga Pesada 1', plate: 'RTV-8815',
    driver: 'Amelia Sandoval', status: 'idle',
    position: { lat: 19.4189, lng: -99.1290, speedKmh: 0, headingDeg: 12, timestamp: now() },
  },
  {
    id: 'v-04', deviceId: 'TRK-9A55C7', label: 'Reparto Sur', plate: 'HKB-6624',
    driver: 'Teodoro Lizárraga', status: 'moving',
    position: { lat: 19.4102, lng: -99.1638, speedKmh: 47.2, headingDeg: 305, timestamp: now() },
  },
  {
    id: 'v-05', deviceId: 'TRK-6E20B3', label: 'Servicio Técnico', plate: 'CFN-1907',
    driver: 'Marisol Aguirre', status: 'offline',
    position: { lat: 19.4455, lng: -99.1183, speedKmh: 0, headingDeg: 258, timestamp: now() - 412_000 },
  },
];

export const ROUTES: Record<string, [number, number][]> = {
  'v-01': [[19.4361, -99.1421], [19.4402, -99.1358], [19.4437, -99.1281], [19.4398, -99.1209], [19.4331, -99.1247], [19.4318, -99.1355]],
  'v-02': [[19.4278, -99.1507], [19.4221, -99.1489], [19.4166, -99.1512], [19.4149, -99.1588], [19.4207, -99.1631], [19.4265, -99.1573]],
  'v-03': [[19.4189, -99.1290]],
  'v-04': [[19.4102, -99.1638], [19.4058, -99.1712], [19.4093, -99.1786], [19.4171, -99.1794], [19.4213, -99.1719], [19.4166, -99.1651]],
  'v-05': [[19.4455, -99.1183]],
};
```

- [ ] **Step 2: Verificar que compila**

```bash
npx tsc --noEmit
```

Esperado: sin errores.

- [ ] **Step 3: Commit**

```bash
git add lib/data/fixtures.ts
git commit -m "feat: add mock fleet fixtures and patrol routes"
```

---

### Task 1.5: Contrato de fuente de datos y simulador

**Files:**
- Create: `lib/data/dataSource.ts`, `lib/data/mockDataSource.ts`, `lib/data/createDataSource.ts`
- Test: `lib/data/mockDataSource.test.ts`

**Interfaces:**
- Consumes: `Vehicle`, `Position`, `PositionUpdate`, `INITIAL_FLEET`, `ROUTES`, `bearingDegrees`, `haversineMeters`
- Produces:
  - `TrackerDataSource` con `connect()`, `disconnect()`, `onSnapshot(cb)`, `onPositionUpdate(cb)`, `getHistory(vehicleId, fromTs, toTs)`
  - `createMockDataSource(tickMs?: number): TrackerDataSource`
  - `createDataSource(): TrackerDataSource`

- [ ] **Step 1: Escribir el test que falla**

Crear `lib/data/mockDataSource.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createMockDataSource } from './mockDataSource';

describe('createMockDataSource', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('emits a snapshot on connect', () => {
    const source = createMockDataSource(1000);
    const seen: unknown[] = [];
    source.onSnapshot((fleet) => seen.push(fleet));
    source.connect();
    expect(seen).toHaveLength(1);
    expect(Array.isArray(seen[0])).toBe(true);
  });

  it('emits position updates on each tick', () => {
    const source = createMockDataSource(1000);
    const updates: unknown[] = [];
    source.onPositionUpdate((u) => updates.push(u));
    source.connect();
    vi.advanceTimersByTime(3000);
    expect(updates.length).toBeGreaterThan(0);
    source.disconnect();
  });

  it('stops emitting after disconnect', () => {
    const source = createMockDataSource(1000);
    const updates: unknown[] = [];
    source.onPositionUpdate((u) => updates.push(u));
    source.connect();
    vi.advanceTimersByTime(2000);
    const countBefore = updates.length;
    source.disconnect();
    vi.advanceTimersByTime(5000);
    expect(updates.length).toBe(countBefore);
  });

  it('moves a moving vehicle to a new coordinate', () => {
    const source = createMockDataSource(1000);
    const updates: { vehicleId: string; position: { lat: number; lng: number } }[] = [];
    source.onPositionUpdate((u) => updates.push(u));
    source.connect();
    vi.advanceTimersByTime(1000);
    const first = updates.find((u) => u.vehicleId === 'v-01');
    expect(first).toBeDefined();
    expect(first!.position.lat).not.toBe(19.4361);
    source.disconnect();
  });

  it('resolves history for a known vehicle', async () => {
    const source = createMockDataSource(1000);
    source.connect();
    vi.advanceTimersByTime(3000);
    const history = await source.getHistory('v-01', 0, Date.now());
    expect(history.length).toBeGreaterThan(0);
    source.disconnect();
  });
});
```

- [ ] **Step 2: Correr el test para confirmar que falla**

```bash
npm run test -- lib/data/mockDataSource.test.ts
```

Esperado: FAIL, "Cannot find module './mockDataSource'".

- [ ] **Step 3: Definir el contrato**

Crear `lib/data/dataSource.ts`:

```ts
import type { Vehicle, Position, PositionUpdate } from './types';

export type Unsubscribe = () => void;

export interface TrackerDataSource {
  connect(): void;
  disconnect(): void;
  onSnapshot(cb: (vehicles: Vehicle[]) => void): Unsubscribe;
  onPositionUpdate(cb: (update: PositionUpdate) => void): Unsubscribe;
  getHistory(vehicleId: string, fromTs: number, toTs: number): Promise<Position[]>;
}
```

- [ ] **Step 4: Implementar el simulador**

Crear `lib/data/mockDataSource.ts`. Cada vehículo con ruta avanza hacia su siguiente waypoint; al llegar, toma el próximo, y al terminar la ruta vuelve al inicio.

```ts
import type { Vehicle, Position, PositionUpdate } from './types';
import type { TrackerDataSource, Unsubscribe } from './dataSource';
import { INITIAL_FLEET, ROUTES } from './fixtures';
import { bearingDegrees } from '@/lib/geo/bearing';
import { haversineMeters } from '@/lib/geo/haversine';

const HISTORY_CAP = 500;
const ARRIVAL_THRESHOLD_M = 40;

interface Walker {
  vehicle: Vehicle;
  route: [number, number][];
  target: number;
}

export function createMockDataSource(tickMs = 1000): TrackerDataSource {
  const walkers = new Map<string, Walker>();
  const history = new Map<string, Position[]>();
  const snapshotSubs = new Set<(v: Vehicle[]) => void>();
  const updateSubs = new Set<(u: PositionUpdate) => void>();
  let timer: ReturnType<typeof setInterval> | null = null;

  function reset() {
    walkers.clear();
    history.clear();
    for (const v of INITIAL_FLEET) {
      const vehicle: Vehicle = { ...v, position: { ...v.position } };
      walkers.set(v.id, { vehicle, route: ROUTES[v.id] ?? [], target: 1 });
      history.set(v.id, [{ ...v.position }]);
    }
  }

  function record(id: string, position: Position) {
    const buffer = history.get(id) ?? [];
    buffer.push(position);
    if (buffer.length > HISTORY_CAP) buffer.shift();
    history.set(id, buffer);
  }

  function step(walker: Walker): PositionUpdate | null {
    const { vehicle, route } = walker;
    if (vehicle.status === 'offline' || route.length < 2) return null;

    const current: [number, number] = [vehicle.position.lat, vehicle.position.lng];
    const target = route[walker.target % route.length];
    if (!target) return null;

    const distance = haversineMeters(current, target);
    if (distance < ARRIVAL_THRESHOLD_M) {
      walker.target = (walker.target + 1) % route.length;
    }

    // velocidad orgánica entre 18 y 54 km/h
    const speedKmh = 18 + Math.random() * 36;
    const metersThisTick = (speedKmh * 1000 / 3600) * (tickMs / 1000);
    const ratio = Math.min(1, metersThisTick / Math.max(distance, 1));

    const lat = current[0] + (target[0] - current[0]) * ratio;
    const lng = current[1] + (target[1] - current[1]) * ratio;

    const position: Position = {
      lat,
      lng,
      speedKmh: Number(speedKmh.toFixed(1)),
      headingDeg: Math.round(bearingDegrees(current, target)),
      timestamp: Date.now(),
    };

    vehicle.position = position;
    vehicle.status = 'moving';
    record(vehicle.id, position);

    return { vehicleId: vehicle.id, position, status: 'moving' };
  }

  return {
    connect() {
      reset();
      const fleet = [...walkers.values()].map((w) => ({ ...w.vehicle }));
      snapshotSubs.forEach((cb) => cb(fleet));

      timer = setInterval(() => {
        for (const walker of walkers.values()) {
          const update = step(walker);
          if (update) updateSubs.forEach((cb) => cb(update));
        }
      }, tickMs);
    },

    disconnect() {
      if (timer !== null) clearInterval(timer);
      timer = null;
    },

    onSnapshot(cb): Unsubscribe {
      snapshotSubs.add(cb);
      return () => snapshotSubs.delete(cb);
    },

    onPositionUpdate(cb): Unsubscribe {
      updateSubs.add(cb);
      return () => updateSubs.delete(cb);
    },

    async getHistory(vehicleId, fromTs, toTs): Promise<Position[]> {
      const buffer = history.get(vehicleId) ?? [];
      return buffer.filter((p) => p.timestamp >= fromTs && p.timestamp <= toTs);
    },
  };
}
```

- [ ] **Step 5: Crear la factory**

Crear `lib/data/createDataSource.ts`. Esta es la única puerta de entrada que usa el resto de la app.

```ts
import type { TrackerDataSource } from './dataSource';
import { createMockDataSource } from './mockDataSource';

export function createDataSource(): TrackerDataSource {
  // Cuando exista el backend real, esta rama devolverá createSocketDataSource().
  return createMockDataSource(1000);
}
```

- [ ] **Step 6: Correr los tests para confirmar que pasan**

```bash
npm run test -- lib/data/mockDataSource.test.ts
```

Esperado: PASS, 5 tests.

- [ ] **Step 7: Commit**

```bash
git add lib/data
git commit -m "feat: add tracker data source contract and mock simulator"
```

---

### Task 1.6: Slice de vehículos y selectores

**Files:**
- Create: `store/vehiclesSlice.ts`, `store/selectors.ts`
- Modify: `store/index.ts`
- Test: `store/vehiclesSlice.test.ts`

**Interfaces:**
- Consumes: `Vehicle`, `PositionUpdate`
- Produces: acciones `snapshotReceived`, `positionUpdated`, `vehicleSelected`, `vehicleDeselected`, `connectionChanged`; selectores `selectAllVehicles`, `selectVehicleById`, `selectSelectedVehicle`, `selectFilteredVehicles`

- [ ] **Step 1: Escribir el test que falla**

Crear `store/vehiclesSlice.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import reducer, {
  snapshotReceived,
  positionUpdated,
  vehicleSelected,
  vehicleDeselected,
} from './vehiclesSlice';
import type { Vehicle } from '@/lib/data/types';

const sample: Vehicle = {
  id: 'v-01', deviceId: 'TRK-7F2A91', label: 'Reparto Norte', plate: 'MDX-4471',
  driver: 'Rosalía Betancourt', status: 'moving',
  position: { lat: 19.4361, lng: -99.1421, speedKmh: 38.4, headingDeg: 71, timestamp: 1000 },
};

describe('vehiclesSlice', () => {
  const empty = reducer(undefined, { type: '@@INIT' });

  it('starts empty and disconnected', () => {
    expect(empty.allIds).toEqual([]);
    expect(empty.connection).toBe('idle');
  });

  it('stores a snapshot by id', () => {
    const next = reducer(empty, snapshotReceived([sample]));
    expect(next.allIds).toEqual(['v-01']);
    expect(next.byId['v-01']?.plate).toBe('MDX-4471');
    expect(next.connection).toBe('live');
  });

  it('applies a position update', () => {
    const loaded = reducer(empty, snapshotReceived([sample]));
    const next = reducer(loaded, positionUpdated({
      vehicleId: 'v-01',
      position: { lat: 19.44, lng: -99.14, speedKmh: 41.9, headingDeg: 80, timestamp: 2000 },
      status: 'moving',
    }));
    expect(next.byId['v-01']?.position.lat).toBe(19.44);
    expect(next.byId['v-01']?.position.speedKmh).toBe(41.9);
  });

  it('ignores updates for unknown vehicles', () => {
    const next = reducer(empty, positionUpdated({
      vehicleId: 'ghost',
      position: { lat: 0, lng: 0, speedKmh: 0, headingDeg: 0, timestamp: 1 },
      status: 'idle',
    }));
    expect(next.allIds).toEqual([]);
  });

  it('selects and deselects a vehicle', () => {
    const loaded = reducer(empty, snapshotReceived([sample]));
    const selected = reducer(loaded, vehicleSelected('v-01'));
    expect(selected.selectedId).toBe('v-01');
    expect(reducer(selected, vehicleDeselected()).selectedId).toBeNull();
  });
});
```

- [ ] **Step 2: Correr el test para confirmar que falla**

```bash
npm run test -- store/vehiclesSlice.test.ts
```

Esperado: FAIL, módulo no encontrado.

- [ ] **Step 3: Implementar el slice**

Crear `store/vehiclesSlice.ts`:

```ts
import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { Vehicle, PositionUpdate } from '@/lib/data/types';

export type ConnectionState = 'idle' | 'connecting' | 'live' | 'error';

interface VehiclesState {
  byId: Record<string, Vehicle>;
  allIds: string[];
  selectedId: string | null;
  connection: ConnectionState;
}

const initialState: VehiclesState = {
  byId: {},
  allIds: [],
  selectedId: null,
  connection: 'idle',
};

const vehiclesSlice = createSlice({
  name: 'vehicles',
  initialState,
  reducers: {
    snapshotReceived(state, action: PayloadAction<Vehicle[]>) {
      state.byId = {};
      state.allIds = [];
      for (const vehicle of action.payload) {
        state.byId[vehicle.id] = vehicle;
        state.allIds.push(vehicle.id);
      }
      state.connection = 'live';
    },
    positionUpdated(state, action: PayloadAction<PositionUpdate>) {
      const vehicle = state.byId[action.payload.vehicleId];
      if (!vehicle) return;
      vehicle.position = action.payload.position;
      vehicle.status = action.payload.status;
    },
    vehicleSelected(state, action: PayloadAction<string>) {
      state.selectedId = action.payload;
    },
    vehicleDeselected(state) {
      state.selectedId = null;
    },
    connectionChanged(state, action: PayloadAction<ConnectionState>) {
      state.connection = action.payload;
    },
  },
});

export const {
  snapshotReceived,
  positionUpdated,
  vehicleSelected,
  vehicleDeselected,
  connectionChanged,
} = vehiclesSlice.actions;

export default vehiclesSlice.reducer;
```

- [ ] **Step 4: Correr el test para confirmar que pasa**

```bash
npm run test -- store/vehiclesSlice.test.ts
```

Esperado: PASS, 5 tests.

- [ ] **Step 5: Escribir los selectores memoizados**

Crear `store/selectors.ts`. `selectFilteredVehicles` usa `createSelector` para no recalcular ni crear arrays nuevos cuando los filtros no cambian.

```ts
import { createSelector } from '@reduxjs/toolkit';
import type { RootState } from './index';

export const selectVehiclesById = (s: RootState) => s.vehicles.byId;
export const selectVehicleIds = (s: RootState) => s.vehicles.allIds;
export const selectSelectedId = (s: RootState) => s.vehicles.selectedId;
export const selectConnection = (s: RootState) => s.vehicles.connection;
export const selectFilters = (s: RootState) => s.ui.filters;

export const selectVehicleById = (s: RootState, id: string) => s.vehicles.byId[id];

export const selectSelectedVehicle = createSelector(
  [selectVehiclesById, selectSelectedId],
  (byId, id) => (id ? byId[id] : undefined),
);

export const selectAllVehicles = createSelector(
  [selectVehiclesById, selectVehicleIds],
  (byId, ids) => ids.map((id) => byId[id]).filter((v) => v !== undefined),
);

export const selectFilteredVehicleIds = createSelector(
  [selectAllVehicles, selectFilters],
  (vehicles, filters) => {
    const term = filters.search.trim().toLowerCase();
    return vehicles
      .filter((v) => filters.status === 'all' || v.status === filters.status)
      .filter((v) =>
        term === '' ||
        v.label.toLowerCase().includes(term) ||
        v.plate.toLowerCase().includes(term) ||
        v.driver.toLowerCase().includes(term),
      )
      .map((v) => v.id);
  },
);

export const selectFleetCounts = createSelector([selectAllVehicles], (vehicles) => ({
  total: vehicles.length,
  moving: vehicles.filter((v) => v.status === 'moving').length,
  idle: vehicles.filter((v) => v.status === 'idle').length,
  offline: vehicles.filter((v) => v.status === 'offline').length,
}));
```

- [ ] **Step 6: Registrar el reducer en el store**

En `store/index.ts`, agregar al objeto `reducer`:

```ts
import vehiclesReducer from './vehiclesSlice';

export const store = configureStore({
  reducer: {
    ui: uiReducer,
    vehicles: vehiclesReducer,
  },
});
```

- [ ] **Step 7: Verificar la suite completa**

```bash
npm run test
```

Esperado: todos los tests pasan.

- [ ] **Step 8: Commit**

```bash
git add store
git commit -m "feat: add vehicles slice and memoized fleet selectors"
```

---

### Task 1.7: Middleware que conecta la fuente de datos

**Files:**
- Create: `store/dataSourceMiddleware.ts`
- Modify: `store/index.ts`
- Create: `components/shell/DataSourceBridge.tsx`
- Modify: `app/page.tsx`

**Interfaces:**
- Consumes: `createDataSource`, `snapshotReceived`, `positionUpdated`, `connectionChanged`
- Produces: acciones `dataSourceConnected`, `dataSourceDisconnected`

- [ ] **Step 1: Escribir el middleware**

Crear `store/dataSourceMiddleware.ts`:

```ts
import { createListenerMiddleware, createAction } from '@reduxjs/toolkit';
import { createDataSource } from '@/lib/data/createDataSource';
import type { TrackerDataSource, Unsubscribe } from '@/lib/data/dataSource';
import { snapshotReceived, positionUpdated, connectionChanged } from './vehiclesSlice';

export const dataSourceConnected = createAction('dataSource/connected');
export const dataSourceDisconnected = createAction('dataSource/disconnected');

export const dataSourceMiddleware = createListenerMiddleware();

let source: TrackerDataSource | null = null;
let teardown: Unsubscribe[] = [];

dataSourceMiddleware.startListening({
  actionCreator: dataSourceConnected,
  effect: async (_action, api) => {
    if (source) return;
    api.dispatch(connectionChanged('connecting'));

    source = createDataSource();
    teardown = [
      source.onSnapshot((fleet) => api.dispatch(snapshotReceived(fleet))),
      source.onPositionUpdate((update) => api.dispatch(positionUpdated(update))),
    ];
    source.connect();
  },
});

dataSourceMiddleware.startListening({
  actionCreator: dataSourceDisconnected,
  effect: async (_action, api) => {
    teardown.forEach((fn) => fn());
    teardown = [];
    source?.disconnect();
    source = null;
    api.dispatch(connectionChanged('idle'));
  },
});

export function getDataSource(): TrackerDataSource | null {
  return source;
}
```

- [ ] **Step 2: Registrar el middleware**

En `store/index.ts`:

```ts
import { dataSourceMiddleware } from './dataSourceMiddleware';

export const store = configureStore({
  reducer: { ui: uiReducer, vehicles: vehiclesReducer },
  middleware: (getDefault) => getDefault().prepend(dataSourceMiddleware.middleware),
});
```

- [ ] **Step 3: Crear el puente de ciclo de vida**

Crear `components/shell/DataSourceBridge.tsx`:

```tsx
'use client';

import { useEffect } from 'react';
import { useAppDispatch } from '@/store/hooks';
import { dataSourceConnected, dataSourceDisconnected } from '@/store/dataSourceMiddleware';

export function DataSourceBridge() {
  const dispatch = useAppDispatch();

  useEffect(() => {
    dispatch(dataSourceConnected());
    return () => {
      dispatch(dataSourceDisconnected());
    };
  }, [dispatch]);

  return null;
}
```

- [ ] **Step 4: Montarlo en la página**

En `app/page.tsx`:

```tsx
import { DashboardShell } from '@/components/shell/DashboardShell';
import { DataSourceBridge } from '@/components/shell/DataSourceBridge';

export default function Page() {
  return (
    <>
      <DataSourceBridge />
      <DashboardShell />
    </>
  );
}
```

- [ ] **Step 5: Verificar en Redux DevTools**

```bash
npm run dev
```

Esperado: al cargar la página aparece `vehicles/snapshotReceived` una vez, seguido de `vehicles/positionUpdated` varias veces por segundo. El estado `vehicles.byId` cambia coordenadas.

- [ ] **Step 6: Commit**

```bash
git add store/dataSourceMiddleware.ts store/index.ts components/shell/DataSourceBridge.tsx app/page.tsx
git commit -m "feat: wire tracker data source into the store via listener middleware"
```

**Demo de Sprint 1:** Redux DevTools muestra la flota inicial y actualizaciones de posición continuas. `npm run test` pasa completo.

---

## Sprint 2 — Mapa en vivo

**Goal:** Los vehículos se ven moviéndose sobre el mapa.

**Demo:** Abrir la app; cinco marcadores en el mapa, cuatro moviéndose suavemente, uno gris fijo (offline).

### Task 2.1: Canvas de Leaflet

**Files:**
- Create: `components/map/MapCanvas.tsx`, `components/map/MapView.tsx`, `components/map/MapSkeleton.tsx`
- Modify: `app/page.tsx`

**Interfaces:**
- Produces: `<MapView />` que renderiza Leaflet sin romper SSR; `MapCanvas` expone la instancia vía contexto `MapContext`

- [ ] **Step 1: Crear el skeleton de carga**

Crear `components/map/MapSkeleton.tsx`:

```tsx
export function MapSkeleton() {
  return (
    <div className="flex h-full w-full items-center justify-center bg-surface-sunk">
      <span className="font-mono text-xs uppercase tracking-[0.02em] text-text-faint">
        cargando mapa
      </span>
    </div>
  );
}
```

- [ ] **Step 2: Crear el canvas de Leaflet**

Crear `components/map/MapCanvas.tsx`:

```tsx
'use client';

import { createContext, useContext, useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const MapContext = createContext<L.Map | null>(null);
export const useMap = () => useContext(MapContext);

const CITY_CENTER: [number, number] = [19.4326, -99.1332];

export default function MapCanvas({ children }: { children?: React.ReactNode }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<L.Map | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const instance = L.map(containerRef.current, {
      center: CITY_CENTER,
      zoom: 13,
      zoomControl: false,
      attributionControl: true,
    });

    L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; OpenStreetMap, &copy; CARTO',
      maxZoom: 19,
    }).addTo(instance);

    L.control.zoom({ position: 'topright' }).addTo(instance);
    setMap(instance);

    return () => {
      instance.remove();
      setMap(null);
    };
  }, []);

  return (
    <div ref={containerRef} className="h-full w-full">
      <MapContext.Provider value={map}>{map ? children : null}</MapContext.Provider>
    </div>
  );
}
```

- [ ] **Step 3: Crear el wrapper con dynamic import**

Crear `components/map/MapView.tsx`:

```tsx
'use client';

import dynamic from 'next/dynamic';
import { MapSkeleton } from './MapSkeleton';

const MapCanvas = dynamic(() => import('./MapCanvas'), {
  ssr: false,
  loading: () => <MapSkeleton />,
});

export function MapView({ children }: { children?: React.ReactNode }) {
  return <MapCanvas>{children}</MapCanvas>;
}
```

- [ ] **Step 4: Montarlo en la página**

En `app/page.tsx`, pasar el mapa al shell:

```tsx
import { DashboardShell } from '@/components/shell/DashboardShell';
import { DataSourceBridge } from '@/components/shell/DataSourceBridge';
import { MapView } from '@/components/map/MapView';

export default function Page() {
  return (
    <>
      <DataSourceBridge />
      <DashboardShell map={<MapView />} />
    </>
  );
}
```

- [ ] **Step 5: Verificar que no rompe el build de producción**

```bash
npm run build
```

Esperado: build exitoso. Si aparece "window is not defined", el `dynamic` con `ssr: false` no se aplicó correctamente.

```bash
npm run dev
```

Esperado: mapa de CDMX con tiles claros, control de zoom arriba a la derecha, sin errores de consola.

- [ ] **Step 6: Commit**

```bash
git add components/map app/page.tsx
git commit -m "feat: render Leaflet map with CARTO light tiles, SSR-safe"
```

---

### Task 2.2: Icono de marcador

**Files:**
- Create: `components/map/markerIcon.ts`
- Test: `components/map/markerIcon.test.ts`

**Interfaces:**
- Consumes: `VehicleStatus`
- Produces: `buildMarkerIcon(status: VehicleStatus, headingDeg: number, isSelected: boolean): L.DivIcon`

Usar `divIcon` en vez del icono default de Leaflet evita el problema clásico de rutas de imagen rotas con bundlers, y permite colorear por estado y rotar por rumbo.

- [ ] **Step 1: Escribir el test que falla**

Crear `components/map/markerIcon.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { buildMarkerHtml } from './markerIcon';

describe('buildMarkerHtml', () => {
  it('applies the heading rotation', () => {
    expect(buildMarkerHtml('moving', 90, false)).toContain('rotate(90deg)');
  });

  it('uses the moving status colour token', () => {
    expect(buildMarkerHtml('moving', 0, false)).toContain('var(--status-moving)');
  });

  it('uses the accent colour when selected', () => {
    expect(buildMarkerHtml('moving', 0, true)).toContain('var(--accent)');
  });

  it('dims an offline vehicle', () => {
    expect(buildMarkerHtml('offline', 0, false)).toContain('var(--status-offline)');
  });
});
```

- [ ] **Step 2: Correr el test para confirmar que falla**

```bash
npm run test -- components/map/markerIcon.test.ts
```

Esperado: FAIL, módulo no encontrado.

- [ ] **Step 3: Implementar el icono**

Crear `components/map/markerIcon.ts`. `buildMarkerHtml` está separado de `buildMarkerIcon` para poder testear el HTML sin instanciar Leaflet en jsdom.

```ts
import L from 'leaflet';
import type { VehicleStatus } from '@/lib/data/types';

const STATUS_COLOR: Record<VehicleStatus, string> = {
  moving: 'var(--status-moving)',
  idle: 'var(--status-idle)',
  offline: 'var(--status-offline)',
  alert: 'var(--status-alert)',
};

export function buildMarkerHtml(
  status: VehicleStatus,
  headingDeg: number,
  isSelected: boolean,
): string {
  const fill = isSelected ? 'var(--accent)' : STATUS_COLOR[status];
  const ring = isSelected ? '3px' : '2px';
  const opacity = status === 'offline' ? '0.55' : '1';

  return `
    <div style="
      width:26px;height:26px;
      transform:rotate(${headingDeg}deg);
      transition:transform 1000ms linear;
      opacity:${opacity};
    ">
      <svg viewBox="0 0 26 26" width="26" height="26" aria-hidden="true">
        <circle cx="13" cy="13" r="10" fill="${fill}"
                stroke="var(--bg)" stroke-width="${ring}" />
        <path d="M13 5 L17 13 L13 11 L9 13 Z" fill="var(--bg)" />
      </svg>
    </div>
  `;
}

export function buildMarkerIcon(
  status: VehicleStatus,
  headingDeg: number,
  isSelected: boolean,
): L.DivIcon {
  return L.divIcon({
    html: buildMarkerHtml(status, headingDeg, isSelected),
    className: 'vehicle-marker',
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  });
}
```

Agregar al final de `app/globals.css` para que el marcador se mueva suave entre ticks:

```css
.vehicle-marker {
  background: none;
  border: none;
  transition: transform 1000ms linear;
}

@media (prefers-reduced-motion: reduce) {
  .vehicle-marker,
  .vehicle-marker > div {
    transition: none;
  }
}
```

- [ ] **Step 4: Correr el test para confirmar que pasa**

```bash
npm run test -- components/map/markerIcon.test.ts
```

Esperado: PASS, 4 tests.

- [ ] **Step 5: Commit**

```bash
git add components/map/markerIcon.ts components/map/markerIcon.test.ts app/globals.css
git commit -m "feat: add status-coloured, heading-rotated vehicle marker icon"
```

---

### Task 2.3: Marcadores en vivo (actualización imperativa)

**Files:**
- Create: `components/map/useVehicleMarkers.ts`, `components/map/VehicleMarkers.tsx`
- Modify: `components/map/MapView.tsx` uso en `app/page.tsx`

**Interfaces:**
- Consumes: `useMap`, `buildMarkerIcon`, `store`, `selectVehiclesById`, `selectVehicleIds`, `selectSelectedId`, `vehicleSelected`
- Produces: `<VehicleMarkers />`

Esta es la tarea donde se aplica la decisión de performance del spec: React crea y destruye marcadores, pero las actualizaciones de posición se aplican por fuera del ciclo de render.

- [ ] **Step 1: Escribir el hook**

Crear `components/map/useVehicleMarkers.ts`:

```ts
'use client';

import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { useStore } from 'react-redux';
import type { RootState } from '@/store';
import { useAppDispatch } from '@/store/hooks';
import { vehicleSelected } from '@/store/vehiclesSlice';
import { buildMarkerIcon } from './markerIcon';

export function useVehicleMarkers(map: L.Map | null) {
  const store = useStore<RootState>();
  const dispatch = useAppDispatch();
  const markers = useRef(new Map<string, L.Marker>());

  useEffect(() => {
    if (!map) return;

    const sync = () => {
      const state = store.getState();
      const { byId, allIds, selectedId } = state.vehicles;
      const live = markers.current;

      // quitar marcadores de vehículos que ya no existen
      for (const [id, marker] of live) {
        if (!allIds.includes(id)) {
          marker.remove();
          live.delete(id);
        }
      }

      for (const id of allIds) {
        const vehicle = byId[id];
        if (!vehicle) continue;

        const { lat, lng, headingDeg } = vehicle.position;
        const existing = live.get(id);

        if (!existing) {
          const marker = L.marker([lat, lng], {
            icon: buildMarkerIcon(vehicle.status, headingDeg, selectedId === id),
            keyboard: true,
            alt: `${vehicle.label}, placa ${vehicle.plate}`,
          });
          marker.on('click', () => dispatch(vehicleSelected(id)));
          marker.addTo(map);
          live.set(id, marker);
          continue;
        }

        existing.setLatLng([lat, lng]);
        existing.setIcon(buildMarkerIcon(vehicle.status, headingDeg, selectedId === id));
      }
    };

    sync();
    const unsubscribe = store.subscribe(sync);

    return () => {
      unsubscribe();
      for (const marker of markers.current.values()) marker.remove();
      markers.current.clear();
    };
  }, [map, store, dispatch]);
}
```

- [ ] **Step 2: Crear el componente que lo usa**

Crear `components/map/VehicleMarkers.tsx`:

```tsx
'use client';

import { useMap } from './MapCanvas';
import { useVehicleMarkers } from './useVehicleMarkers';

export function VehicleMarkers() {
  const map = useMap();
  useVehicleMarkers(map);
  return null;
}
```

- [ ] **Step 3: Montarlo dentro del mapa**

En `app/page.tsx`:

```tsx
<DashboardShell
  map={
    <MapView>
      <VehicleMarkers />
    </MapView>
  }
/>
```

Import: `import { VehicleMarkers } from '@/components/map/VehicleMarkers';`

- [ ] **Step 4: Verificar el movimiento**

```bash
npm run dev
```

Esperado: cinco marcadores. Cuatro se desplazan de forma continua, no a saltos. El de `v-05` (offline) está gris y atenuado, sin moverse. La flecha de cada marcador apunta en la dirección del avance.

- [ ] **Step 5: Verificar que no hay tormenta de re-renders**

Abrir React DevTools, activar "Highlight updates when components render". Esperado: los componentes React no parpadean cada segundo. Solo el DOM del marcador cambia.

- [ ] **Step 6: Commit**

```bash
git add components/map/useVehicleMarkers.ts components/map/VehicleMarkers.tsx app/page.tsx
git commit -m "feat: render live vehicle markers with imperative position updates"
```

**Demo de Sprint 2:** Los vehículos se mueven sobre el mapa en tiempo real sin trabas.

---

## Sprint 3 — Lista lateral y selección

**Goal:** Panel de flota funcional con búsqueda, filtro, selección y navegación por teclado.

**Demo:** Escribir "MDX" en el buscador filtra a un vehículo. Clic en un ítem centra el mapa. Flechas y Enter funcionan sin ratón.

### Task 3.1: Indicador de estado accesible

**Files:**
- Create: `components/fleet/StatusDot.tsx`
- Test: `components/fleet/StatusDot.test.tsx`

**Interfaces:**
- Consumes: `VehicleStatus`
- Produces: `<StatusDot status={...} />`

El estado nunca se comunica solo por color: cada estado tiene forma distinta y etiqueta accesible.

- [ ] **Step 1: Escribir el test que falla**

Crear `components/fleet/StatusDot.test.tsx`:

```tsx
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { StatusDot } from './StatusDot';

describe('StatusDot', () => {
  it('labels a moving vehicle in Spanish', () => {
    render(<StatusDot status="moving" />);
    expect(screen.getByLabelText('En movimiento')).toBeInTheDocument();
  });

  it('labels an offline vehicle', () => {
    render(<StatusDot status="offline" />);
    expect(screen.getByLabelText('Sin señal')).toBeInTheDocument();
  });

  it('labels an alerting vehicle', () => {
    render(<StatusDot status="alert" />);
    expect(screen.getByLabelText('Alerta')).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Correr el test para confirmar que falla**

```bash
npm run test -- components/fleet/StatusDot.test.tsx
```

Esperado: FAIL, módulo no encontrado.

- [ ] **Step 3: Implementar el componente**

Crear `components/fleet/StatusDot.tsx`:

```tsx
import type { VehicleStatus } from '@/lib/data/types';

const LABEL: Record<VehicleStatus, string> = {
  moving: 'En movimiento',
  idle: 'Detenido',
  offline: 'Sin señal',
  alert: 'Alerta',
};

const COLOR: Record<VehicleStatus, string> = {
  moving: 'var(--status-moving)',
  idle: 'var(--status-idle)',
  offline: 'var(--status-offline)',
  alert: 'var(--status-alert)',
};

export function StatusDot({ status }: { status: VehicleStatus }) {
  const color = COLOR[status];

  return (
    <span role="img" aria-label={LABEL[status]} className="inline-flex h-2.5 w-2.5 shrink-0">
      <svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true">
        {status === 'moving' && <circle cx="5" cy="5" r="4.5" fill={color} />}
        {status === 'idle' && (
          <circle cx="5" cy="5" r="3.5" fill="none" stroke={color} strokeWidth="2" />
        )}
        {status === 'offline' && <rect x="1" y="4" width="8" height="2" fill={color} />}
        {status === 'alert' && <path d="M5 0.5 L9.5 9 L0.5 9 Z" fill={color} />}
      </svg>
    </span>
  );
}
```

- [ ] **Step 4: Correr el test para confirmar que pasa**

```bash
npm run test -- components/fleet/StatusDot.test.tsx
```

Esperado: PASS, 3 tests.

- [ ] **Step 5: Commit**

```bash
git add components/fleet/StatusDot.tsx components/fleet/StatusDot.test.tsx
git commit -m "feat: add shape-plus-colour status indicator"
```

---

### Task 3.2: Ítem de lista memoizado

**Files:**
- Create: `components/fleet/VehicleListItem.tsx`

**Interfaces:**
- Consumes: `selectVehicleById`, `selectSelectedId`, `vehicleSelected`, `StatusDot`
- Produces: `<VehicleListItem id={...} />`

Cada ítem se suscribe solo a su propio vehículo. Mover el vehículo A no re-renderiza los demás.

- [ ] **Step 1: Implementar el ítem**

Crear `components/fleet/VehicleListItem.tsx`:

```tsx
'use client';

import { memo } from 'react';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { vehicleSelected } from '@/store/vehiclesSlice';
import { selectVehicleById, selectSelectedId } from '@/store/selectors';
import { StatusDot } from './StatusDot';

export const VehicleListItem = memo(function VehicleListItem({ id }: { id: string }) {
  const dispatch = useAppDispatch();
  const vehicle = useAppSelector((s) => selectVehicleById(s, id));
  const isSelected = useAppSelector(selectSelectedId) === id;

  if (!vehicle) return null;

  return (
    <li>
      <button
        type="button"
        onClick={() => dispatch(vehicleSelected(id))}
        aria-current={isSelected ? 'true' : undefined}
        className={[
          'flex w-full items-start gap-3 px-4 py-3 text-left',
          'transition-colors duration-[120ms]',
          '[@media(hover:hover)_and_(pointer:fine)]:hover:bg-surface-sunk',
          'active:scale-[0.99] active:transition-transform active:duration-[140ms]',
          isSelected ? 'bg-accent-weak' : '',
        ].join(' ')}
      >
        <span className="mt-1.5">
          <StatusDot status={vehicle.status} />
        </span>

        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{vehicle.label}</span>
          <span className="block truncate text-xs text-text-muted">{vehicle.driver}</span>
        </span>

        <span className="shrink-0 text-right">
          <span className="block font-mono text-[13px] tabular-nums">
            {vehicle.position.speedKmh.toFixed(1)}
          </span>
          <span className="block font-mono text-[11px] uppercase tracking-[0.02em] text-text-faint">
            km/h
          </span>
        </span>
      </button>
    </li>
  );
});
```

- [ ] **Step 2: Verificar que compila**

```bash
npx tsc --noEmit
```

Esperado: sin errores.

- [ ] **Step 3: Commit**

```bash
git add components/fleet/VehicleListItem.tsx
git commit -m "feat: add memoized vehicle list item"
```

---

### Task 3.3: Filtros y lista con estados vacío y de carga

**Files:**
- Create: `components/fleet/FleetFilters.tsx`, `components/fleet/VehicleList.tsx`
- Create: `components/ui/EmptyState.tsx`, `components/ui/Skeleton.tsx`
- Modify: `app/page.tsx`

**Interfaces:**
- Consumes: `selectFilteredVehicleIds`, `selectConnection`, `selectFilters`, `searchChanged`, `statusFilterChanged`
- Produces: `<VehicleList />`, `<FleetFilters />`, `<EmptyState />`, `<Skeleton />`

- [ ] **Step 1: Crear los componentes de estado**

Crear `components/ui/Skeleton.tsx`:

```tsx
export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded bg-surface-sunk ${className}`} />;
}
```

Crear `components/ui/EmptyState.tsx`:

```tsx
export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="flex flex-col items-center gap-1.5 px-6 py-10 text-center">
      <p className="text-sm font-medium text-text-muted">{title}</p>
      {hint ? <p className="max-w-[36ch] text-xs text-text-faint">{hint}</p> : null}
    </div>
  );
}
```

- [ ] **Step 2: Crear los filtros**

Crear `components/fleet/FleetFilters.tsx`:

```tsx
'use client';

import { MagnifyingGlass } from '@phosphor-icons/react';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { searchChanged, statusFilterChanged } from '@/store/uiSlice';
import { selectFilters, selectFleetCounts } from '@/store/selectors';
import type { VehicleStatus } from '@/lib/data/types';

const OPTIONS: { value: VehicleStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'moving', label: 'En ruta' },
  { value: 'idle', label: 'Detenidos' },
  { value: 'offline', label: 'Sin señal' },
];

export function FleetFilters() {
  const dispatch = useAppDispatch();
  const filters = useAppSelector(selectFilters);
  const counts = useAppSelector(selectFleetCounts);

  return (
    <div className="flex flex-col gap-3 border-b border-border p-4">
      <label className="relative block">
        <span className="sr-only">Buscar vehículo por nombre, placa o conductor</span>
        <MagnifyingGlass
          size={15}
          weight="regular"
          className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-text-faint"
        />
        <input
          type="search"
          value={filters.search}
          onChange={(e) => dispatch(searchChanged(e.target.value))}
          placeholder="Buscar placa o conductor"
          className="w-full rounded-md border border-border bg-bg py-2 pl-8 pr-3 text-sm placeholder:text-text-faint"
        />
      </label>

      <div className="flex flex-wrap gap-1.5">
        {OPTIONS.map((option) => {
          const active = filters.status === option.value;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => dispatch(statusFilterChanged(option.value))}
              aria-pressed={active}
              className={[
                'rounded-full border px-2.5 py-1 text-xs transition-colors duration-[120ms]',
                'active:scale-[0.97] active:transition-transform active:duration-[140ms]',
                active
                  ? 'border-accent bg-accent-weak text-accent'
                  : 'border-border text-text-muted [@media(hover:hover)_and_(pointer:fine)]:hover:border-border-strong',
              ].join(' ')}
            >
              {option.label}
            </button>
          );
        })}
      </div>

      <p className="font-mono text-[11px] tabular-nums text-text-faint">
        {counts.moving} en ruta · {counts.idle} detenidos · {counts.offline} sin señal
      </p>
    </div>
  );
}
```

- [ ] **Step 3: Crear la lista**

Crear `components/fleet/VehicleList.tsx`:

```tsx
'use client';

import { useAppSelector } from '@/store/hooks';
import { selectFilteredVehicleIds, selectConnection, selectFilters } from '@/store/selectors';
import { VehicleListItem } from './VehicleListItem';
import { FleetFilters } from './FleetFilters';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';

export function VehicleList() {
  const ids = useAppSelector(selectFilteredVehicleIds);
  const connection = useAppSelector(selectConnection);
  const filters = useAppSelector(selectFilters);

  const isLoading = connection === 'idle' || connection === 'connecting';
  const isFiltering = filters.search !== '' || filters.status !== 'all';

  return (
    <>
      <FleetFilters />

      {isLoading ? (
        <div className="flex flex-col gap-2 p-4" aria-busy="true">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      ) : ids.length === 0 ? (
        <EmptyState
          title={isFiltering ? 'Ningún vehículo coincide' : 'Sin vehículos conectados'}
          hint={
            isFiltering
              ? 'Probá con otra placa, conductor o quitá el filtro de estado.'
              : 'Los vehículos aparecen acá en cuanto el rastreador reporta posición.'
          }
        />
      ) : (
        <ul className="divide-y divide-border overflow-y-auto">
          {ids.map((id) => (
            <VehicleListItem key={id} id={id} />
          ))}
        </ul>
      )}
    </>
  );
}
```

- [ ] **Step 4: Montarla en el sidebar**

En `app/page.tsx`:

```tsx
<DashboardShell
  sidebar={<VehicleList />}
  map={<MapView><VehicleMarkers /></MapView>}
/>
```

Import: `import { VehicleList } from '@/components/fleet/VehicleList';`

- [ ] **Step 5: Verificar los tres estados**

```bash
npm run dev
```

Esperado:
- Al primer render aparecen skeletons, no un spinner.
- Luego, cinco vehículos separados por líneas de 1px, sin cards.
- Escribir "MDX" filtra a uno solo.
- Escribir "zzz" muestra el estado vacío con el texto de filtro.
- Los números de velocidad están en mono y no bailan al actualizarse.

- [ ] **Step 6: Commit**

```bash
git add components/fleet components/ui app/page.tsx
git commit -m "feat: add fleet list with filters, skeleton and empty states"
```

---

### Task 3.4: Centrar el mapa al seleccionar, y navegación por teclado

**Files:**
- Create: `components/map/useFocusSelected.ts`, `components/map/FocusController.tsx`
- Modify: `components/fleet/VehicleList.tsx`
- Modify: `app/page.tsx`

**Interfaces:**
- Consumes: `useMap`, `selectSelectedVehicle`, `selectFilteredVehicleIds`, `vehicleSelected`, `vehicleDeselected`
- Produces: `<FocusController />`

- [ ] **Step 1: Escribir el hook de enfoque**

Crear `components/map/useFocusSelected.ts`:

```ts
'use client';

import { useEffect, useRef } from 'react';
import type L from 'leaflet';
import { useAppSelector } from '@/store/hooks';
import { selectSelectedId, selectVehiclesById } from '@/store/selectors';

export function useFocusSelected(map: L.Map | null) {
  const selectedId = useAppSelector(selectSelectedId);
  const byId = useAppSelector(selectVehiclesById);
  const lastFocused = useRef<string | null>(null);

  useEffect(() => {
    if (!map || !selectedId) return;
    // Solo volar cuando cambia la selección, no en cada movimiento del vehículo.
    if (lastFocused.current === selectedId) return;

    const vehicle = byId[selectedId];
    if (!vehicle) return;

    lastFocused.current = selectedId;
    map.flyTo([vehicle.position.lat, vehicle.position.lng], 15, { duration: 0.6 });
  }, [map, selectedId, byId]);

  useEffect(() => {
    if (!selectedId) lastFocused.current = null;
  }, [selectedId]);
}
```

- [ ] **Step 2: Crear el controlador**

Crear `components/map/FocusController.tsx`:

```tsx
'use client';

import { useMap } from './MapCanvas';
import { useFocusSelected } from './useFocusSelected';

export function FocusController() {
  const map = useMap();
  useFocusSelected(map);
  return null;
}
```

Montarlo junto a `<VehicleMarkers />` en `app/page.tsx`.

- [ ] **Step 3: Agregar navegación por teclado a la lista**

En `components/fleet/VehicleList.tsx`, envolver el `<ul>` con un manejador de teclado. Agregar los imports necesarios (`useAppDispatch`, `vehicleSelected`, `vehicleDeselected`, `selectSelectedId`) y la función:

```tsx
const dispatch = useAppDispatch();
const selectedId = useAppSelector(selectSelectedId);

function handleKeyDown(event: React.KeyboardEvent<HTMLUListElement>) {
  if (ids.length === 0) return;

  if (event.key === 'Escape') {
    dispatch(vehicleDeselected());
    return;
  }

  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;

  event.preventDefault();
  const current = selectedId ? ids.indexOf(selectedId) : -1;
  const delta = event.key === 'ArrowDown' ? 1 : -1;
  const nextIndex = (current + delta + ids.length) % ids.length;
  const nextId = ids[nextIndex];
  if (nextId) dispatch(vehicleSelected(nextId));
}
```

Y en el JSX:

```tsx
<ul
  className="divide-y divide-border overflow-y-auto"
  onKeyDown={handleKeyDown}
  aria-label="Vehículos de la flota"
>
```

- [ ] **Step 4: Verificar la interacción**

```bash
npm run dev
```

Esperado:
- Clic en un ítem: el mapa vuela suavemente a ese vehículo, el marcador cambia a color acento, el ítem queda con fondo `accent-weak`.
- El mapa **no** vuelve a centrarse cada segundo mientras el vehículo se mueve.
- Con foco en la lista, flecha abajo cambia la selección; Escape la limpia.

- [ ] **Step 5: Commit**

```bash
git add components/map/useFocusSelected.ts components/map/FocusController.tsx components/fleet/VehicleList.tsx app/page.tsx
git commit -m "feat: fly map to selected vehicle and add keyboard navigation"
```

**Demo de Sprint 3:** La lista filtra, selecciona y centra el mapa. Todo el flujo funciona sin ratón.

---

## Sprint 4 — Historial y reproducción de ruta

**Goal:** Ver el recorrido pasado de un vehículo y reproducirlo.

**Demo:** Seleccionar un vehículo, ver su polilínea de recorrido, presionar play y ver un marcador fantasma repitiendo el trayecto.

### Task 4.1: Slice de historial con ring buffer

**Files:**
- Create: `store/historySlice.ts`
- Modify: `store/index.ts`, `store/dataSourceMiddleware.ts`
- Test: `store/historySlice.test.ts`

**Interfaces:**
- Consumes: `Position`, `PositionUpdate`
- Produces: acciones `positionRecorded`, `playbackStarted`, `playbackPaused`, `playbackCursorMoved`, `playbackSpeedChanged`, `playbackStopped`; constante `HISTORY_CAP = 500`

- [ ] **Step 1: Escribir el test que falla**

Crear `store/historySlice.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import reducer, { positionRecorded, playbackStarted, playbackCursorMoved, HISTORY_CAP } from './historySlice';
import type { Position } from '@/lib/data/types';

const pos = (t: number): Position => ({
  lat: 19.4 + t * 0.0001, lng: -99.1, speedKmh: 30, headingDeg: 90, timestamp: t,
});

describe('historySlice', () => {
  const empty = reducer(undefined, { type: '@@INIT' });

  it('records positions per vehicle', () => {
    let state = reducer(empty, positionRecorded({ vehicleId: 'v-01', position: pos(1) }));
    state = reducer(state, positionRecorded({ vehicleId: 'v-01', position: pos(2) }));
    expect(state.byVehicleId['v-01']).toHaveLength(2);
  });

  it('caps the buffer and drops the oldest point', () => {
    let state = empty;
    for (let i = 0; i < HISTORY_CAP + 10; i++) {
      state = reducer(state, positionRecorded({ vehicleId: 'v-01', position: pos(i) }));
    }
    const buffer = state.byVehicleId['v-01'];
    expect(buffer).toHaveLength(HISTORY_CAP);
    expect(buffer![0]!.timestamp).toBe(10);
  });

  it('keeps vehicles separate', () => {
    let state = reducer(empty, positionRecorded({ vehicleId: 'v-01', position: pos(1) }));
    state = reducer(state, positionRecorded({ vehicleId: 'v-02', position: pos(1) }));
    expect(state.byVehicleId['v-01']).toHaveLength(1);
    expect(state.byVehicleId['v-02']).toHaveLength(1);
  });

  it('starts playback at the first point', () => {
    const state = reducer(empty, playbackStarted('v-01'));
    expect(state.playback).toEqual({
      vehicleId: 'v-01', isPlaying: true, cursorIndex: 0, speedMultiplier: 1,
    });
  });

  it('moves the playback cursor', () => {
    let state = reducer(empty, playbackStarted('v-01'));
    state = reducer(state, playbackCursorMoved(7));
    expect(state.playback.cursorIndex).toBe(7);
  });
});
```

- [ ] **Step 2: Correr el test para confirmar que falla**

```bash
npm run test -- store/historySlice.test.ts
```

Esperado: FAIL, módulo no encontrado.

- [ ] **Step 3: Implementar el slice**

Crear `store/historySlice.ts`:

```ts
import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { Position } from '@/lib/data/types';

export const HISTORY_CAP = 500;

interface PlaybackState {
  vehicleId: string | null;
  isPlaying: boolean;
  cursorIndex: number;
  speedMultiplier: 1 | 2 | 4;
}

interface HistoryState {
  byVehicleId: Record<string, Position[]>;
  playback: PlaybackState;
}

const initialState: HistoryState = {
  byVehicleId: {},
  playback: { vehicleId: null, isPlaying: false, cursorIndex: 0, speedMultiplier: 1 },
};

const historySlice = createSlice({
  name: 'history',
  initialState,
  reducers: {
    positionRecorded(
      state,
      action: PayloadAction<{ vehicleId: string; position: Position }>,
    ) {
      const { vehicleId, position } = action.payload;
      const buffer = state.byVehicleId[vehicleId] ?? [];
      buffer.push(position);
      if (buffer.length > HISTORY_CAP) buffer.shift();
      state.byVehicleId[vehicleId] = buffer;
    },
    playbackStarted(state, action: PayloadAction<string>) {
      state.playback = {
        vehicleId: action.payload,
        isPlaying: true,
        cursorIndex: 0,
        speedMultiplier: 1,
      };
    },
    playbackPaused(state) {
      state.playback.isPlaying = false;
    },
    playbackResumed(state) {
      state.playback.isPlaying = true;
    },
    playbackCursorMoved(state, action: PayloadAction<number>) {
      state.playback.cursorIndex = action.payload;
    },
    playbackSpeedChanged(state, action: PayloadAction<1 | 2 | 4>) {
      state.playback.speedMultiplier = action.payload;
    },
    playbackStopped(state) {
      state.playback = { vehicleId: null, isPlaying: false, cursorIndex: 0, speedMultiplier: 1 };
    },
  },
});

export const {
  positionRecorded,
  playbackStarted,
  playbackPaused,
  playbackResumed,
  playbackCursorMoved,
  playbackSpeedChanged,
  playbackStopped,
} = historySlice.actions;

export default historySlice.reducer;
```

- [ ] **Step 4: Correr el test para confirmar que pasa**

```bash
npm run test -- store/historySlice.test.ts
```

Esperado: PASS, 5 tests.

- [ ] **Step 5: Registrar el reducer y alimentar el historial**

En `store/index.ts` agregar `history: historyReducer`.

En `store/dataSourceMiddleware.ts`, dentro del efecto de `dataSourceConnected`, cambiar la suscripción de posiciones para que también grabe historial:

```ts
source.onPositionUpdate((update) => {
  api.dispatch(positionUpdated(update));
  api.dispatch(positionRecorded({ vehicleId: update.vehicleId, position: update.position }));
}),
```

Import: `import { positionRecorded } from './historySlice';`

- [ ] **Step 6: Agregar selectores de historial**

Al final de `store/selectors.ts`:

```ts
export const selectHistoryByVehicle = (s: RootState) => s.history.byVehicleId;
export const selectPlayback = (s: RootState) => s.history.playback;

export const selectSelectedHistory = createSelector(
  [selectHistoryByVehicle, selectSelectedId],
  (byVehicle, id) => (id ? byVehicle[id] ?? [] : []),
);

export const selectPlaybackHistory = createSelector(
  [selectHistoryByVehicle, selectPlayback],
  (byVehicle, playback) => (playback.vehicleId ? byVehicle[playback.vehicleId] ?? [] : []),
);
```

- [ ] **Step 7: Verificar en DevTools**

```bash
npm run dev
```

Esperado: tras 20 segundos, `history.byVehicleId['v-01']` tiene aproximadamente 20 posiciones y sigue creciendo hasta toparse en 500.

- [ ] **Step 8: Commit**

```bash
git add store
git commit -m "feat: add history slice with capped ring buffer and playback state"
```

---

### Task 4.2: Polilínea de recorrido

**Files:**
- Create: `components/map/useRoutePolyline.ts`, `components/map/RoutePolyline.tsx`
- Modify: `app/page.tsx`

**Interfaces:**
- Consumes: `useMap`, `selectSelectedHistory`
- Produces: `<RoutePolyline />`

- [ ] **Step 1: Escribir el hook**

Crear `components/map/useRoutePolyline.ts`:

```ts
'use client';

import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { useStore } from 'react-redux';
import type { RootState } from '@/store';
import { selectSelectedHistory } from '@/store/selectors';

export function useRoutePolyline(map: L.Map | null) {
  const store = useStore<RootState>();
  const lineRef = useRef<L.Polyline | null>(null);

  useEffect(() => {
    if (!map) return;

    const sync = () => {
      const history = selectSelectedHistory(store.getState());
      const points = history.map((p) => [p.lat, p.lng] as [number, number]);

      if (points.length < 2) {
        lineRef.current?.remove();
        lineRef.current = null;
        return;
      }

      if (!lineRef.current) {
        lineRef.current = L.polyline(points, {
          color: 'oklch(0.55 0.15 20)',
          weight: 3,
          opacity: 0.75,
          lineJoin: 'round',
        }).addTo(map);
        return;
      }

      lineRef.current.setLatLngs(points);
    };

    sync();
    const unsubscribe = store.subscribe(sync);

    return () => {
      unsubscribe();
      lineRef.current?.remove();
      lineRef.current = null;
    };
  }, [map, store]);
}
```

Leaflet no acepta `var(--accent)` en opciones de path, por eso el color va literal en OKLCH. Debe mantenerse igual al token del spec.

- [ ] **Step 2: Crear el componente**

Crear `components/map/RoutePolyline.tsx`:

```tsx
'use client';

import { useMap } from './MapCanvas';
import { useRoutePolyline } from './useRoutePolyline';

export function RoutePolyline() {
  const map = useMap();
  useRoutePolyline(map);
  return null;
}
```

Montarlo en `app/page.tsx` dentro de `<MapView>`.

- [ ] **Step 3: Verificar el trazo**

```bash
npm run dev
```

Esperado: al seleccionar un vehículo, aparece una línea color arcilla marcando el camino recorrido desde que se abrió la app. Al deseleccionar, la línea desaparece.

- [ ] **Step 4: Commit**

```bash
git add components/map/useRoutePolyline.ts components/map/RoutePolyline.tsx app/page.tsx
git commit -m "feat: draw travelled route polyline for the selected vehicle"
```

---

### Task 4.3: Controles de reproducción

**Files:**
- Create: `components/playback/PlaybackControls.tsx`, `components/playback/usePlaybackTimer.ts`
- Create: `components/map/PlaybackGhost.tsx`
- Modify: `app/page.tsx`

**Interfaces:**
- Consumes: `selectPlayback`, `selectPlaybackHistory`, `selectSelectedId`, acciones de playback, `useMap`
- Produces: `<PlaybackControls />`, `<PlaybackGhost />`

- [ ] **Step 1: Escribir el temporizador de reproducción**

Crear `components/playback/usePlaybackTimer.ts`:

```ts
'use client';

import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { selectPlayback, selectPlaybackHistory } from '@/store/selectors';
import { playbackCursorMoved, playbackPaused } from '@/store/historySlice';

const BASE_STEP_MS = 400;

export function usePlaybackTimer() {
  const dispatch = useAppDispatch();
  const playback = useAppSelector(selectPlayback);
  const history = useAppSelector(selectPlaybackHistory);

  useEffect(() => {
    if (!playback.isPlaying || history.length < 2) return;

    const interval = setInterval(() => {
      const next = playback.cursorIndex + 1;
      if (next >= history.length) {
        dispatch(playbackPaused());
        return;
      }
      dispatch(playbackCursorMoved(next));
    }, BASE_STEP_MS / playback.speedMultiplier);

    return () => clearInterval(interval);
  }, [dispatch, playback.isPlaying, playback.cursorIndex, playback.speedMultiplier, history.length]);
}
```

- [ ] **Step 2: Crear los controles**

Crear `components/playback/PlaybackControls.tsx`:

```tsx
'use client';

import { Play, Pause, X } from '@phosphor-icons/react';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { selectPlayback, selectPlaybackHistory, selectSelectedId, selectSelectedHistory } from '@/store/selectors';
import {
  playbackStarted, playbackPaused, playbackResumed,
  playbackCursorMoved, playbackSpeedChanged, playbackStopped,
} from '@/store/historySlice';
import { usePlaybackTimer } from './usePlaybackTimer';

const SPEEDS: (1 | 2 | 4)[] = [1, 2, 4];

export function PlaybackControls() {
  usePlaybackTimer();

  const dispatch = useAppDispatch();
  const selectedId = useAppSelector(selectSelectedId);
  const selectedHistory = useAppSelector(selectSelectedHistory);
  const playback = useAppSelector(selectPlayback);
  const playbackHistory = useAppSelector(selectPlaybackHistory);

  if (!selectedId) return null;

  const isActive = playback.vehicleId === selectedId;
  const canPlay = selectedHistory.length >= 2;

  return (
    <div
      className="absolute bottom-5 left-1/2 z-[1000] flex -translate-x-1/2 items-center gap-3
                 rounded-lg border border-border bg-surface px-3 py-2 shadow-[0_8px_24px_-12px_oklch(0.25_0.012_45_/_0.3)]"
    >
      {!isActive ? (
        <button
          type="button"
          disabled={!canPlay}
          onClick={() => dispatch(playbackStarted(selectedId))}
          className="flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-bg
                     transition-transform duration-[140ms] active:scale-[0.97] disabled:opacity-40"
        >
          <Play size={13} weight="fill" />
          Reproducir recorrido
        </button>
      ) : (
        <>
          <button
            type="button"
            aria-label={playback.isPlaying ? 'Pausar' : 'Continuar'}
            onClick={() => dispatch(playback.isPlaying ? playbackPaused() : playbackResumed())}
            className="rounded-md p-1.5 transition-transform duration-[140ms] active:scale-[0.97]
                       [@media(hover:hover)_and_(pointer:fine)]:hover:bg-surface-sunk"
          >
            {playback.isPlaying ? <Pause size={15} weight="fill" /> : <Play size={15} weight="fill" />}
          </button>

          <input
            type="range"
            min={0}
            max={Math.max(0, playbackHistory.length - 1)}
            value={playback.cursorIndex}
            onChange={(e) => dispatch(playbackCursorMoved(Number(e.target.value)))}
            aria-label="Posición en el recorrido"
            className="w-48 accent-[oklch(0.55_0.15_20)]"
          />

          <span className="font-mono text-[11px] tabular-nums text-text-muted">
            {playback.cursorIndex + 1}/{playbackHistory.length}
          </span>

          <div className="flex gap-1">
            {SPEEDS.map((speed) => (
              <button
                key={speed}
                type="button"
                onClick={() => dispatch(playbackSpeedChanged(speed))}
                aria-pressed={playback.speedMultiplier === speed}
                className={[
                  'rounded px-1.5 py-0.5 font-mono text-[11px] tabular-nums transition-colors duration-[120ms]',
                  playback.speedMultiplier === speed
                    ? 'bg-accent-weak text-accent'
                    : 'text-text-faint',
                ].join(' ')}
              >
                {speed}x
              </button>
            ))}
          </div>

          <button
            type="button"
            aria-label="Cerrar reproducción"
            onClick={() => dispatch(playbackStopped())}
            className="rounded-md p-1.5 transition-transform duration-[140ms] active:scale-[0.97]
                       [@media(hover:hover)_and_(pointer:fine)]:hover:bg-surface-sunk"
          >
            <X size={14} />
          </button>
        </>
      )}
    </div>
  );
}
```

- [ ] **Step 3: Crear el marcador fantasma**

Crear `components/map/PlaybackGhost.tsx`:

```tsx
'use client';

import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { useMap } from './MapCanvas';
import { useAppSelector } from '@/store/hooks';
import { selectPlayback, selectPlaybackHistory } from '@/store/selectors';

export function PlaybackGhost() {
  const map = useMap();
  const playback = useAppSelector(selectPlayback);
  const history = useAppSelector(selectPlaybackHistory);
  const markerRef = useRef<L.Marker | null>(null);

  useEffect(() => {
    if (!map) return;

    const point = playback.vehicleId ? history[playback.cursorIndex] : undefined;

    if (!point) {
      markerRef.current?.remove();
      markerRef.current = null;
      return;
    }

    const icon = L.divIcon({
      className: 'playback-ghost',
      html: `<div style="width:18px;height:18px;border-radius:50%;
                         background:var(--accent);opacity:0.45;
                         border:2px solid var(--bg);"></div>`,
      iconSize: [18, 18],
      iconAnchor: [9, 9],
    });

    if (!markerRef.current) {
      markerRef.current = L.marker([point.lat, point.lng], { icon, interactive: false }).addTo(map);
    } else {
      markerRef.current.setLatLng([point.lat, point.lng]);
    }
  }, [map, playback.vehicleId, playback.cursorIndex, history]);

  useEffect(() => () => {
    markerRef.current?.remove();
    markerRef.current = null;
  }, []);

  return null;
}
```

- [ ] **Step 4: Montar ambos**

`<PlaybackGhost />` va dentro de `<MapView>`. `<PlaybackControls />` va como hermano del `<MapView />` dentro del prop `map` del shell, envuelto en un fragmento, porque necesita posicionarse absoluto sobre el mapa.

- [ ] **Step 5: Verificar la reproducción**

```bash
npm run dev
```

Esperado:
- Sin vehículo seleccionado no hay controles.
- Seleccionado con menos de dos puntos de historial, el botón está deshabilitado al 40% de opacidad.
- Con historial, "Reproducir recorrido" muestra el punto fantasma avanzando por la línea.
- El slider permite arrastrar a cualquier punto.
- 2x y 4x aceleran visiblemente.
- Al llegar al final, se pausa solo.

- [ ] **Step 6: Commit**

```bash
git add components/playback components/map/PlaybackGhost.tsx app/page.tsx
git commit -m "feat: add route playback with scrubbing and speed control"
```

**Demo de Sprint 4:** Se selecciona un vehículo, se ve su recorrido y se reproduce con control de velocidad.

---

## Sprint 5 — Geofencing

**Goal:** Dibujar zonas en el mapa y recibir alerta cuando un vehículo entra o sale.

**Demo:** Dibujar un círculo alrededor de un vehículo en movimiento, esperar a que salga, ver la alerta.

### Task 5.1: Slice de geofences

**Files:**
- Create: `store/geofencesSlice.ts`
- Modify: `store/index.ts`
- Test: `store/geofencesSlice.test.ts`

**Interfaces:**
- Consumes: `GeofenceZone`, `GeofenceEvent`
- Produces: acciones `zoneAdded`, `zoneRemoved`, `drawingModeChanged`, `geofenceCrossed`, `insideFlagSet`, `eventsCleared`; constante `EVENT_CAP = 50`

- [ ] **Step 1: Escribir el test que falla**

Crear `store/geofencesSlice.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import reducer, { zoneAdded, zoneRemoved, geofenceCrossed, insideFlagSet, EVENT_CAP } from './geofencesSlice';
import type { GeofenceZone } from '@/lib/data/types';

const zone: GeofenceZone = {
  id: 'z-01', name: 'Zona centro', vehicleId: null,
  shape: { type: 'circle', center: [19.4326, -99.1332], radiusM: 1200 },
};

describe('geofencesSlice', () => {
  const empty = reducer(undefined, { type: '@@INIT' });

  it('adds and removes a zone', () => {
    const withZone = reducer(empty, zoneAdded(zone));
    expect(withZone.zoneIds).toEqual(['z-01']);
    expect(reducer(withZone, zoneRemoved('z-01')).zoneIds).toEqual([]);
  });

  it('records a crossing event newest first', () => {
    let state = reducer(empty, geofenceCrossed({
      id: 'e-1', vehicleId: 'v-01', zoneId: 'z-01', type: 'exit', timestamp: 100,
    }));
    state = reducer(state, geofenceCrossed({
      id: 'e-2', vehicleId: 'v-02', zoneId: 'z-01', type: 'enter', timestamp: 200,
    }));
    expect(state.events[0]?.id).toBe('e-2');
  });

  it('caps the event log', () => {
    let state = empty;
    for (let i = 0; i < EVENT_CAP + 5; i++) {
      state = reducer(state, geofenceCrossed({
        id: `e-${i}`, vehicleId: 'v-01', zoneId: 'z-01', type: 'exit', timestamp: i,
      }));
    }
    expect(state.events).toHaveLength(EVENT_CAP);
  });

  it('tracks the inside flag per vehicle and zone', () => {
    const state = reducer(empty, insideFlagSet({ vehicleId: 'v-01', zoneId: 'z-01', inside: true }));
    expect(state.insideMap['v-01']?.['z-01']).toBe(true);
  });

  it('clears the inside flags for a removed zone', () => {
    let state = reducer(empty, zoneAdded(zone));
    state = reducer(state, insideFlagSet({ vehicleId: 'v-01', zoneId: 'z-01', inside: true }));
    state = reducer(state, zoneRemoved('z-01'));
    expect(state.insideMap['v-01']?.['z-01']).toBeUndefined();
  });
});
```

- [ ] **Step 2: Correr el test para confirmar que falla**

```bash
npm run test -- store/geofencesSlice.test.ts
```

Esperado: FAIL, módulo no encontrado.

- [ ] **Step 3: Implementar el slice**

Crear `store/geofencesSlice.ts`:

```ts
import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { GeofenceZone, GeofenceEvent } from '@/lib/data/types';

export const EVENT_CAP = 50;

interface GeofencesState {
  zonesById: Record<string, GeofenceZone>;
  zoneIds: string[];
  events: GeofenceEvent[];
  insideMap: Record<string, Record<string, boolean>>;
  drawingMode: boolean;
}

const initialState: GeofencesState = {
  zonesById: {},
  zoneIds: [],
  events: [],
  insideMap: {},
  drawingMode: false,
};

const geofencesSlice = createSlice({
  name: 'geofences',
  initialState,
  reducers: {
    zoneAdded(state, action: PayloadAction<GeofenceZone>) {
      state.zonesById[action.payload.id] = action.payload;
      state.zoneIds.push(action.payload.id);
      state.drawingMode = false;
    },
    zoneRemoved(state, action: PayloadAction<string>) {
      delete state.zonesById[action.payload];
      state.zoneIds = state.zoneIds.filter((id) => id !== action.payload);
      for (const vehicleId of Object.keys(state.insideMap)) {
        delete state.insideMap[vehicleId]?.[action.payload];
      }
      state.events = state.events.filter((e) => e.zoneId !== action.payload);
    },
    drawingModeChanged(state, action: PayloadAction<boolean>) {
      state.drawingMode = action.payload;
    },
    geofenceCrossed(state, action: PayloadAction<GeofenceEvent>) {
      state.events.unshift(action.payload);
      if (state.events.length > EVENT_CAP) state.events.pop();
    },
    insideFlagSet(
      state,
      action: PayloadAction<{ vehicleId: string; zoneId: string; inside: boolean }>,
    ) {
      const { vehicleId, zoneId, inside } = action.payload;
      state.insideMap[vehicleId] ??= {};
      state.insideMap[vehicleId]![zoneId] = inside;
    },
    eventsCleared(state) {
      state.events = [];
    },
  },
});

export const {
  zoneAdded, zoneRemoved, drawingModeChanged,
  geofenceCrossed, insideFlagSet, eventsCleared,
} = geofencesSlice.actions;

export default geofencesSlice.reducer;
```

- [ ] **Step 4: Correr el test para confirmar que pasa**

```bash
npm run test -- store/geofencesSlice.test.ts
```

Esperado: PASS, 5 tests.

- [ ] **Step 5: Registrar el reducer**

En `store/index.ts` agregar `geofences: geofencesReducer`.

- [ ] **Step 6: Commit**

```bash
git add store/geofencesSlice.ts store/geofencesSlice.test.ts store/index.ts
git commit -m "feat: add geofences slice with capped event log and inside tracking"
```

---

### Task 5.2: Listener de detección de cruce

**Files:**
- Create: `store/geofenceListener.ts`
- Modify: `store/index.ts`

**Interfaces:**
- Consumes: `positionUpdated`, `isInsideZone`, `insideFlagSet`, `geofenceCrossed`
- Produces: `geofenceListener` (listener middleware)

La detección compara el estado anterior contra el actual. Sin `insideMap` no se distingue "está afuera" de "acaba de salir", así que solo se emite evento cuando el flag cambia.

- [ ] **Step 1: Escribir el listener**

Crear `store/geofenceListener.ts`:

```ts
import { createListenerMiddleware } from '@reduxjs/toolkit';
import type { RootState } from './index';
import { positionUpdated } from './vehiclesSlice';
import { insideFlagSet, geofenceCrossed } from './geofencesSlice';
import { isInsideZone } from '@/lib/geo/checkGeofence';

export const geofenceListener = createListenerMiddleware();

geofenceListener.startListening({
  actionCreator: positionUpdated,
  effect: async (action, api) => {
    const state = api.getState() as RootState;
    const { vehicleId, position } = action.payload;
    const point: [number, number] = [position.lat, position.lng];

    for (const zoneId of state.geofences.zoneIds) {
      const zone = state.geofences.zonesById[zoneId];
      if (!zone) continue;
      if (zone.vehicleId !== null && zone.vehicleId !== vehicleId) continue;

      const inside = isInsideZone(point, zone.shape);
      const wasInside = state.geofences.insideMap[vehicleId]?.[zoneId];

      if (wasInside === undefined) {
        api.dispatch(insideFlagSet({ vehicleId, zoneId, inside }));
        continue;
      }

      if (wasInside === inside) continue;

      api.dispatch(insideFlagSet({ vehicleId, zoneId, inside }));
      api.dispatch(geofenceCrossed({
        id: `${vehicleId}-${zoneId}-${position.timestamp}`,
        vehicleId,
        zoneId,
        type: inside ? 'enter' : 'exit',
        timestamp: position.timestamp,
      }));
    }
  },
});
```

- [ ] **Step 2: Registrar el listener**

En `store/index.ts`:

```ts
middleware: (getDefault) =>
  getDefault()
    .prepend(dataSourceMiddleware.middleware)
    .prepend(geofenceListener.middleware),
```

- [ ] **Step 3: Verificar que compila**

```bash
npx tsc --noEmit
npm run test
```

Esperado: sin errores, todos los tests pasan.

- [ ] **Step 4: Commit**

```bash
git add store/geofenceListener.ts store/index.ts
git commit -m "feat: detect geofence crossings via listener middleware"
```

---

### Task 5.3: Dibujar zonas en el mapa

**Files:**
- Create: `components/map/GeofenceDrawLayer.tsx`
- Modify: `app/page.tsx`

**Interfaces:**
- Consumes: `useMap`, `zoneAdded`, `zoneRemoved`, `selectZones`
- Produces: `<GeofenceDrawLayer />`

- [ ] **Step 1: Agregar los selectores de zonas**

Al final de `store/selectors.ts`:

```ts
export const selectZonesById = (s: RootState) => s.geofences.zonesById;
export const selectZoneIds = (s: RootState) => s.geofences.zoneIds;
export const selectGeofenceEvents = (s: RootState) => s.geofences.events;

export const selectZones = createSelector(
  [selectZonesById, selectZoneIds],
  (byId, ids) => ids.map((id) => byId[id]).filter((z) => z !== undefined),
);
```

- [ ] **Step 2: Crear la capa de dibujo**

Crear `components/map/GeofenceDrawLayer.tsx`:

```tsx
'use client';

import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet-draw';
import 'leaflet-draw/dist/leaflet.draw.css';
import { useMap } from './MapCanvas';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { zoneAdded } from '@/store/geofencesSlice';
import { selectZones } from '@/store/selectors';
import type { GeofenceZone } from '@/lib/data/types';

const ZONE_STYLE = {
  color: 'oklch(0.68 0.16 65)',
  weight: 2,
  fillOpacity: 0.08,
};

export function GeofenceDrawLayer() {
  const map = useMap();
  const dispatch = useAppDispatch();
  const zones = useAppSelector(selectZones);
  const groupRef = useRef<L.FeatureGroup | null>(null);

  // instalar el control de dibujo una sola vez
  useEffect(() => {
    if (!map) return;

    const group = new L.FeatureGroup();
    group.addTo(map);
    groupRef.current = group;

    const control = new L.Control.Draw({
      position: 'topright',
      draw: {
        circle: { shapeOptions: ZONE_STYLE },
        polygon: { shapeOptions: ZONE_STYLE, allowIntersection: false },
        rectangle: false,
        polyline: false,
        marker: false,
        circlemarker: false,
      },
      edit: { featureGroup: group, edit: false },
    });
    map.addControl(control);

    const onCreated = (event: L.LeafletEvent) => {
      const layer = (event as unknown as { layer: L.Layer }).layer;
      const id = `z-${Date.now()}`;

      let zone: GeofenceZone | null = null;

      if (layer instanceof L.Circle) {
        const c = layer.getLatLng();
        zone = {
          id,
          name: `Zona ${id.slice(-4)}`,
          vehicleId: null,
          shape: { type: 'circle', center: [c.lat, c.lng], radiusM: layer.getRadius() },
        };
      } else if (layer instanceof L.Polygon) {
        const ring = (layer.getLatLngs()[0] ?? []) as L.LatLng[];
        if (ring.length >= 3) {
          zone = {
            id,
            name: `Zona ${id.slice(-4)}`,
            vehicleId: null,
            shape: { type: 'polygon', points: ring.map((p) => [p.lat, p.lng] as [number, number]) },
          };
        }
      }

      if (zone) dispatch(zoneAdded(zone));
    };

    map.on(L.Draw.Event.CREATED, onCreated);

    return () => {
      map.off(L.Draw.Event.CREATED, onCreated);
      map.removeControl(control);
      group.remove();
      groupRef.current = null;
    };
  }, [map, dispatch]);

  // redibujar las zonas del store
  useEffect(() => {
    const group = groupRef.current;
    if (!group) return;

    group.clearLayers();

    for (const zone of zones) {
      if (zone.shape.type === 'circle') {
        L.circle(zone.shape.center, { ...ZONE_STYLE, radius: zone.shape.radiusM }).addTo(group);
      } else {
        L.polygon(zone.shape.points, ZONE_STYLE).addTo(group);
      }
    }
  }, [zones]);

  return null;
}
```

- [ ] **Step 3: Montarlo**

Agregar `<GeofenceDrawLayer />` dentro de `<MapView>` en `app/page.tsx`.

- [ ] **Step 4: Verificar el dibujo**

```bash
npm run dev
```

Esperado: controles de círculo y polígono arriba a la derecha. Al dibujar un círculo, queda pintado en ámbar translúcido y aparece en `geofences.zonesById` en DevTools.

Si aparece "L.Control.Draw is not a constructor", falta el side-effect import de `leaflet-draw` o se importó antes que `leaflet`.

- [ ] **Step 5: Commit**

```bash
git add components/map/GeofenceDrawLayer.tsx store/selectors.ts app/page.tsx
git commit -m "feat: draw circular and polygonal geofence zones on the map"
```

---

### Task 5.4: Alertas de geofence

**Files:**
- Create: `components/shell/AlertToaster.tsx`
- Modify: `app/globals.css`, `app/page.tsx`

**Interfaces:**
- Consumes: `selectGeofenceEvents`, `selectVehiclesById`, `selectZonesById`
- Produces: `<AlertToaster />`

- [ ] **Step 1: Agregar la animación de entrada**

Al final de `app/globals.css`:

```css
.toast {
  opacity: 1;
  transform: translateY(0);
  transition: opacity 260ms var(--ease-out), transform 260ms var(--ease-out);
}

@starting-style {
  .toast {
    opacity: 0;
    transform: translateY(12px);
  }
}
```

- [ ] **Step 2: Crear el toaster**

Crear `components/shell/AlertToaster.tsx`. La región es `aria-live="polite"` para que el lector de pantalla anuncie los cruces.

```tsx
'use client';

import { useEffect, useState } from 'react';
import { Warning } from '@phosphor-icons/react';
import { useAppSelector } from '@/store/hooks';
import { selectGeofenceEvents, selectVehiclesById, selectZonesById } from '@/store/selectors';
import type { GeofenceEvent } from '@/lib/data/types';

const VISIBLE_MS = 6000;

export function AlertToaster() {
  const events = useAppSelector(selectGeofenceEvents);
  const byId = useAppSelector(selectVehiclesById);
  const zonesById = useAppSelector(selectZonesById);
  const [visible, setVisible] = useState<GeofenceEvent[]>([]);

  useEffect(() => {
    const latest = events[0];
    if (!latest) return;
    if (visible.some((e) => e.id === latest.id)) return;

    setVisible((current) => [latest, ...current].slice(0, 3));
    const timer = setTimeout(() => {
      setVisible((current) => current.filter((e) => e.id !== latest.id));
    }, VISIBLE_MS);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [events]);

  if (visible.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none absolute bottom-5 right-5 z-[1000] flex flex-col gap-2"
    >
      {visible.map((event) => {
        const vehicle = byId[event.vehicleId];
        const zone = zonesById[event.zoneId];
        const verb = event.type === 'exit' ? 'salió de' : 'entró a';

        return (
          <div
            key={event.id}
            className="toast flex items-start gap-2.5 rounded-lg border border-border bg-surface px-3.5 py-2.5
                       shadow-[0_8px_24px_-12px_oklch(0.25_0.012_45_/_0.35)]"
          >
            <Warning size={16} weight="fill" className="mt-0.5 shrink-0 text-alert" />
            <div className="min-w-0">
              <p className="text-sm font-medium">
                {vehicle?.label ?? event.vehicleId} {verb} {zone?.name ?? 'una zona'}
              </p>
              <p className="font-mono text-[11px] tabular-nums text-text-faint">
                {new Date(event.timestamp).toLocaleTimeString('es-MX')}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
```

- [ ] **Step 3: Montarlo sobre el mapa**

En `app/page.tsx`, junto a `<PlaybackControls />`.

- [ ] **Step 4: Probar el cruce completo**

```bash
npm run dev
```

Pasos:
1. Dibujar un círculo pequeño alrededor de un vehículo en movimiento.
2. Esperar a que salga del círculo.

Esperado: aparece un aviso abajo a la derecha, entra desde abajo con desvanecido, con nombre del vehículo, nombre de zona y hora. Desaparece a los 6 segundos. Máximo tres a la vez.

- [ ] **Step 5: Commit**

```bash
git add components/shell/AlertToaster.tsx app/globals.css app/page.tsx
git commit -m "feat: announce geofence crossings with an accessible toaster"
```

### Task 5.5: Panel de zonas

**Files:**
- Create: `components/geofence/GeofencePanel.tsx`
- Modify: `app/page.tsx`

**Interfaces:**
- Consumes: `selectZones`, `zoneRemoved`, `panelChanged`
- Produces: `<GeofencePanel />`

Sin este panel las zonas se pueden crear pero no borrar, y `zoneRemoved` queda sin quien lo despache.

- [ ] **Step 1: Crear el panel**

Crear `components/geofence/GeofencePanel.tsx`:

```tsx
'use client';

import { Trash, Circle, Polygon } from '@phosphor-icons/react';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { zoneRemoved } from '@/store/geofencesSlice';
import { selectZones } from '@/store/selectors';
import { EmptyState } from '@/components/ui/EmptyState';

export function GeofencePanel() {
  const dispatch = useAppDispatch();
  const zones = useAppSelector(selectZones);

  return (
    <section className="border-t border-border" aria-labelledby="zones-heading">
      <h2
        id="zones-heading"
        className="px-5 pb-2 pt-4 text-xs uppercase tracking-[0.02em] text-text-faint"
      >
        Zonas ({zones.length})
      </h2>

      {zones.length === 0 ? (
        <EmptyState
          title="Sin zonas definidas"
          hint="Usá las herramientas de círculo o polígono en el mapa para marcar un área."
        />
      ) : (
        <ul className="divide-y divide-border">
          {zones.map((zone) => (
            <li key={zone.id} className="flex items-center gap-3 px-5 py-2.5">
              {zone.shape.type === 'circle' ? (
                <Circle size={14} className="shrink-0 text-text-faint" />
              ) : (
                <Polygon size={14} className="shrink-0 text-text-faint" />
              )}

              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm">{zone.name}</span>
                <span className="block font-mono text-[11px] tabular-nums text-text-faint">
                  {zone.shape.type === 'circle'
                    ? `radio ${Math.round(zone.shape.radiusM)} m`
                    : `${zone.shape.points.length} vértices`}
                </span>
              </span>

              <button
                type="button"
                aria-label={`Borrar ${zone.name}`}
                onClick={() => dispatch(zoneRemoved(zone.id))}
                className="rounded-md p-1.5 text-text-muted transition-transform duration-[140ms]
                           active:scale-[0.97]
                           [@media(hover:hover)_and_(pointer:fine)]:hover:bg-surface-sunk
                           [@media(hover:hover)_and_(pointer:fine)]:hover:text-alert"
              >
                <Trash size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
```

- [ ] **Step 2: Montarlo en el sidebar**

En `app/page.tsx`, agregar `<GeofencePanel />` al final del sidebar, después de `<VehicleList />`.

- [ ] **Step 3: Verificar el ciclo completo**

```bash
npm run dev
```

Esperado:
- Sin zonas: estado vacío con la instrucción de dibujo.
- Al dibujar un círculo aparece en la lista con su radio en metros.
- Al borrarlo desaparece del panel y del mapa a la vez, y sus alertas previas se limpian del historial de eventos.

- [ ] **Step 4: Commit**

```bash
git add components/geofence app/page.tsx
git commit -m "feat: add geofence zone panel with removal"
```

---

**Demo de Sprint 5:** Dibujar una zona, verla listada, ver la alerta cuando el vehículo la cruza, y borrarla.

---

## Sprint 6 — Telemetría

**Goal:** Panel con métricas y gráfico de velocidad del vehículo seleccionado.

**Demo:** Seleccionar un vehículo y ver su velocidad graficada en el tiempo, actualizándose en vivo.

### Task 6.1: Panel de estadísticas

**Files:**
- Create: `components/telemetry/VehicleStats.tsx`
- Create: `lib/geo/routeDistance.ts`
- Test: `lib/geo/routeDistance.test.ts`

**Interfaces:**
- Consumes: `haversineMeters`, `Position`, `selectSelectedVehicle`, `selectSelectedHistory`
- Produces: `routeDistanceMeters(points: Position[]): number`, `<VehicleStats />`

- [ ] **Step 1: Escribir el test que falla**

Crear `lib/geo/routeDistance.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { routeDistanceMeters } from './routeDistance';
import type { Position } from '@/lib/data/types';

const at = (lat: number, lng: number): Position => ({
  lat, lng, speedKmh: 0, headingDeg: 0, timestamp: 0,
});

describe('routeDistanceMeters', () => {
  it('returns zero for fewer than two points', () => {
    expect(routeDistanceMeters([])).toBe(0);
    expect(routeDistanceMeters([at(19.4, -99.1)])).toBe(0);
  });

  it('sums the legs of a route', () => {
    const total = routeDistanceMeters([at(0, 0), at(1, 0), at(2, 0)]);
    expect(total).toBeGreaterThan(220_000);
    expect(total).toBeLessThan(224_000);
  });
});
```

- [ ] **Step 2: Correr el test para confirmar que falla**

```bash
npm run test -- lib/geo/routeDistance.test.ts
```

Esperado: FAIL, módulo no encontrado.

- [ ] **Step 3: Implementar la distancia**

Crear `lib/geo/routeDistance.ts`:

```ts
import type { Position } from '@/lib/data/types';
import { haversineMeters } from './haversine';

export function routeDistanceMeters(points: Position[]): number {
  if (points.length < 2) return 0;

  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const current = points[i];
    if (!prev || !current) continue;
    total += haversineMeters([prev.lat, prev.lng], [current.lat, current.lng]);
  }
  return total;
}
```

- [ ] **Step 4: Correr el test para confirmar que pasa**

```bash
npm run test -- lib/geo/routeDistance.test.ts
```

Esperado: PASS, 2 tests.

- [ ] **Step 5: Crear el panel de estadísticas**

Crear `components/telemetry/VehicleStats.tsx`. Sin cards: se usa `divide-y` y espaciado.

```tsx
'use client';

import { useAppSelector } from '@/store/hooks';
import { selectSelectedVehicle, selectSelectedHistory } from '@/store/selectors';
import { routeDistanceMeters } from '@/lib/geo/routeDistance';

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between py-2">
      <span className="text-xs uppercase tracking-[0.02em] text-text-faint">{label}</span>
      <span className="font-mono text-[13px] tabular-nums">{value}</span>
    </div>
  );
}

export function VehicleStats() {
  const vehicle = useAppSelector(selectSelectedVehicle);
  const history = useAppSelector(selectSelectedHistory);

  if (!vehicle) return null;

  const distanceKm = routeDistanceMeters(history) / 1000;
  const speeds = history.map((p) => p.speedKmh);
  const avgSpeed = speeds.length > 0
    ? speeds.reduce((sum, s) => sum + s, 0) / speeds.length
    : 0;

  return (
    <div className="divide-y divide-border px-5 py-1">
      <Row label="Placa" value={vehicle.plate} />
      <Row label="Dispositivo" value={vehicle.deviceId} />
      <Row label="Velocidad" value={`${vehicle.position.speedKmh.toFixed(1)} km/h`} />
      <Row label="Promedio" value={`${avgSpeed.toFixed(1)} km/h`} />
      <Row label="Recorrido" value={`${distanceKm.toFixed(2)} km`} />
      <Row label="Rumbo" value={`${vehicle.position.headingDeg}°`} />
      <Row
        label="Último reporte"
        value={new Date(vehicle.position.timestamp).toLocaleTimeString('es-MX')}
      />
    </div>
  );
}
```

- [ ] **Step 6: Commit**

```bash
git add lib/geo/routeDistance.ts lib/geo/routeDistance.test.ts components/telemetry/VehicleStats.tsx
git commit -m "feat: add route distance helper and vehicle stats panel"
```

---

### Task 6.2: Gráfico de velocidad

**Files:**
- Create: `components/telemetry/SpeedChart.tsx`, `components/telemetry/TelemetryPanel.tsx`
- Modify: `components/shell/DashboardShell.tsx` (uso desde `app/page.tsx`)

**Interfaces:**
- Consumes: `selectSelectedHistory`, `selectSelectedVehicle`, `VehicleStats`
- Produces: `<SpeedChart />`, `<TelemetryPanel />`

- [ ] **Step 1: Crear el gráfico**

Crear `components/telemetry/SpeedChart.tsx`. Se limita a los últimos 60 puntos para que el gráfico siga siendo legible y barato de renderizar.

```tsx
'use client';

import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { useAppSelector } from '@/store/hooks';
import { selectSelectedHistory } from '@/store/selectors';
import { EmptyState } from '@/components/ui/EmptyState';

const WINDOW = 60;

export function SpeedChart() {
  const history = useAppSelector(selectSelectedHistory);

  if (history.length < 2) {
    return (
      <EmptyState
        title="Sin datos de velocidad todavía"
        hint="El gráfico se llena conforme el rastreador reporta posiciones."
      />
    );
  }

  const data = history.slice(-WINDOW).map((p) => ({
    time: new Date(p.timestamp).toLocaleTimeString('es-MX', {
      minute: '2-digit',
      second: '2-digit',
    }),
    speed: p.speedKmh,
  }));

  return (
    <div className="h-40 px-2 py-3">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: -18 }}>
          <CartesianGrid stroke="oklch(0.90 0.008 60)" strokeDasharray="2 4" vertical={false} />
          <XAxis
            dataKey="time"
            tick={{ fontSize: 10, fill: 'oklch(0.65 0.008 55)', fontFamily: 'var(--font-mono)' }}
            tickLine={false}
            axisLine={false}
            minTickGap={28}
          />
          <YAxis
            tick={{ fontSize: 10, fill: 'oklch(0.65 0.008 55)', fontFamily: 'var(--font-mono)' }}
            tickLine={false}
            axisLine={false}
            width={38}
            unit=" "
          />
          <Tooltip
            contentStyle={{
              background: 'oklch(0.968 0.005 60)',
              border: '1px solid oklch(0.90 0.008 60)',
              borderRadius: 6,
              fontSize: 12,
            }}
            formatter={(value: number) => [`${value.toFixed(1)} km/h`, 'Velocidad']}
          />
          <Line
            type="monotone"
            dataKey="speed"
            stroke="oklch(0.55 0.15 20)"
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
```

`isAnimationActive={false}` es deliberado: el gráfico se actualiza cada segundo, y reanimarlo en cada tick sería ruido visual y costo de CPU.

- [ ] **Step 2: Crear el panel contenedor**

Crear `components/telemetry/TelemetryPanel.tsx`:

```tsx
'use client';

import { useAppSelector } from '@/store/hooks';
import { selectSelectedVehicle } from '@/store/selectors';
import { VehicleStats } from './VehicleStats';
import { SpeedChart } from './SpeedChart';
import { EmptyState } from '@/components/ui/EmptyState';

export function TelemetryPanel() {
  const vehicle = useAppSelector(selectSelectedVehicle);

  if (!vehicle) {
    return (
      <EmptyState
        title="Ningún vehículo seleccionado"
        hint="Elegí uno de la lista o tocá su marcador en el mapa para ver su telemetría."
      />
    );
  }

  return (
    <div className="border-t border-border">
      <div className="px-5 pb-1 pt-4">
        <h2 className="text-[17px] font-semibold tracking-[-0.015em]">{vehicle.label}</h2>
        <p className="text-xs text-text-muted">{vehicle.driver}</p>
      </div>
      <SpeedChart />
      <VehicleStats />
    </div>
  );
}
```

- [ ] **Step 3: Montarlo bajo la lista**

En `app/page.tsx`, el sidebar pasa a ser:

```tsx
sidebar={
  <>
    <VehicleList />
    <TelemetryPanel />
  </>
}
```

La lista necesita `flex-1` y el panel `shrink-0` para que la lista haga scroll y el panel quede fijo abajo. Ajustar en `VehicleList.tsx` el `<ul>` a `flex-1 overflow-y-auto`.

- [ ] **Step 4: Verificar el panel**

```bash
npm run dev
```

Esperado:
- Sin selección: estado vacío con texto guía, no un espacio en blanco.
- Con selección: gráfico de velocidad que crece cada segundo, sin re-animarse.
- Todos los números en mono, alineados en columna, sin bailar al actualizarse.

- [ ] **Step 5: Commit**

```bash
git add components/telemetry components/fleet/VehicleList.tsx app/page.tsx
git commit -m "feat: add telemetry panel with live speed chart and vehicle stats"
```

**Demo de Sprint 6:** Todas las funcionalidades presentes: mapa vivo, lista, historial, playback, geofencing y telemetría.

---

## Sprint 7 — Pulido y verificación

**Goal:** Estado de conexión visible, comportamiento responsive, y auditoría de accesibilidad y movimiento.

**Demo:** La app funciona bien en móvil, pasa la auditoría manual completa y `npm run build` termina sin advertencias.

### Task 7.1: Indicador de conexión

**Files:**
- Modify: `components/shell/Topbar.tsx`

**Interfaces:**
- Consumes: `selectConnection`, `selectFleetCounts`

- [ ] **Step 1: Conectar el topbar al store**

Reemplazar `components/shell/Topbar.tsx`:

```tsx
'use client';

import { useAppSelector } from '@/store/hooks';
import { selectConnection, selectFleetCounts } from '@/store/selectors';

const LABEL = {
  idle: 'desconectado',
  connecting: 'conectando',
  live: 'en vivo',
  error: 'sin conexión',
} as const;

const COLOR = {
  idle: 'var(--status-offline)',
  connecting: 'var(--status-idle)',
  live: 'var(--status-moving)',
  error: 'var(--status-alert)',
} as const;

export function Topbar() {
  const connection = useAppSelector(selectConnection);
  const counts = useAppSelector(selectFleetCounts);

  return (
    <header className="flex h-[52px] shrink-0 items-center justify-between border-b border-border bg-surface px-5">
      <span className="text-[17px] font-semibold tracking-[-0.015em]">Rastreo de flota</span>

      <div className="flex items-center gap-4">
        <span className="font-mono text-[11px] tabular-nums text-text-muted">
          {counts.total} vehículos
        </span>
        <span className="flex items-center gap-1.5">
          <span
            className="h-1.5 w-1.5 rounded-full"
            style={{ background: COLOR[connection] }}
            aria-hidden="true"
          />
          <span className="font-mono text-[11px] uppercase tracking-[0.02em] text-text-muted">
            {LABEL[connection]}
          </span>
        </span>
      </div>
    </header>
  );
}
```

- [ ] **Step 2: Verificar**

```bash
npm run dev
```

Esperado: el badge pasa de "conectando" a "en vivo" en el primer segundo y el contador muestra 5.

- [ ] **Step 3: Commit**

```bash
git add components/shell/Topbar.tsx
git commit -m "feat: show connection state and fleet count in the topbar"
```

---

### Task 7.2: Comportamiento responsive

**Files:**
- Modify: `components/shell/DashboardShell.tsx`, `components/shell/Sidebar.tsx`

**Interfaces:**
- Consumes: `selectSidebarCollapsed` (agregar a selectores), `sidebarToggled`

- [ ] **Step 1: Agregar el selector**

En `store/selectors.ts`:

```ts
export const selectSidebarCollapsed = (s: RootState) => s.ui.sidebarCollapsed;
```

- [ ] **Step 2: Hacer el sidebar colapsable en móvil**

Reemplazar `components/shell/Sidebar.tsx`:

```tsx
'use client';

import { CaretDown, CaretUp } from '@phosphor-icons/react';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { sidebarToggled } from '@/store/uiSlice';
import { selectSidebarCollapsed } from '@/store/selectors';

export function Sidebar({ children }: { children?: React.ReactNode }) {
  const dispatch = useAppDispatch();
  const collapsed = useAppSelector(selectSidebarCollapsed);

  return (
    <aside
      className={[
        'flex flex-col overflow-hidden border-border bg-surface',
        // móvil: panel inferior
        'absolute inset-x-0 bottom-0 z-[1100] max-h-[62dvh] border-t',
        collapsed ? 'translate-y-[calc(100%-44px)]' : 'translate-y-0',
        'transition-transform duration-[220ms] ease-[cubic-bezier(0.32,0.72,0,1)]',
        // escritorio: columna izquierda fija
        'md:static md:z-auto md:max-h-none md:w-80 md:shrink-0 md:translate-y-0',
        'md:border-r md:border-t-0 md:transition-none',
      ].join(' ')}
    >
      <button
        type="button"
        onClick={() => dispatch(sidebarToggled())}
        aria-expanded={!collapsed}
        className="flex h-11 min-h-11 w-full items-center justify-center gap-2 border-b border-border
                   text-xs text-text-muted md:hidden"
      >
        {collapsed ? <CaretUp size={14} /> : <CaretDown size={14} />}
        {collapsed ? 'Ver flota' : 'Ocultar flota'}
      </button>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</div>
    </aside>
  );
}
```

- [ ] **Step 3: Ajustar el shell para posicionamiento relativo**

En `components/shell/DashboardShell.tsx`, el contenedor del par sidebar-mapa necesita `relative` para que el panel móvil se ancle:

```tsx
<div className="relative flex min-h-0 flex-1">
```

- [ ] **Step 4: Probar en móvil**

```bash
npm run dev
```

En DevTools, activar la vista de dispositivo a 390×844.

Esperado:
- El mapa ocupa toda la pantalla.
- El panel de flota está abajo, colapsable con un toque.
- Sin scroll horizontal.
- El botón de colapso mide al menos 44px de alto.
- El colapso se anima con la curva de cajón, no con `ease-in`.

- [ ] **Step 5: Commit**

```bash
git add components/shell store/selectors.ts
git commit -m "feat: collapse the fleet panel into a bottom drawer on mobile"
```

---

### Task 7.3: Auditoría final

**Files:** ninguno nuevo; se corrigen hallazgos donde aparezcan.

- [ ] **Step 1: Auditar accesibilidad**

Recorrer la app entera solo con teclado: Tab, flechas, Enter, Escape.

Verificar uno por uno:
- Todo elemento interactivo muestra anillo de foco visible.
- La lista responde a flechas y Escape.
- Los marcadores del mapa son alcanzables por teclado y anuncian su `alt`.
- El toaster de alertas está en una región `aria-live`.
- Ningún estado se comunica solo por color.
- La jerarquía de headings no salta niveles.

Corregir cualquier fallo antes de continuar.

- [ ] **Step 2: Auditar contraste**

En DevTools, abrir el panel de accesibilidad sobre estos elementos:
- Texto principal sobre `--bg`
- `--text-muted` sobre `--surface`
- `--text-faint` sobre `--surface`
- Texto del botón acento sobre `--accent`

Esperado: ≥4.5:1 en todos. Si `--text-faint` no llega, bajar su lightness a `0.600`.

- [ ] **Step 3: Auditar movimiento**

Buscar en el código violaciones a las reglas de movimiento:

```bash
grep -rn "transition: all\|transition-all\|ease-in[^-]\|scale(0)" app components --include="*.tsx" --include="*.css"
```

Esperado: sin resultados. Cualquier hallazgo se reescribe con propiedad explícita y `--ease-out`.

Luego, activar "Emulate prefers-reduced-motion: reduce" en DevTools. Esperado: los marcadores saltan sin interpolar, los paneles aparecen sin desplazarse, la app sigue completamente usable.

- [ ] **Step 4: Auditar las prohibiciones de diseño**

```bash
grep -rn "background-clip: text\|backdrop-blur\|border-l-4\|border-r-4\|#000\|#fff\|#ffffff\|#000000" app components --include="*.tsx" --include="*.css"
```

Esperado: sin resultados.

- [ ] **Step 5: Verificar el build y los tests**

```bash
npm run test
```

Esperado: todos los tests pasan.

```bash
npm run build
```

Esperado: build exitoso, sin errores de "window is not defined" ni advertencias de hidratación.

```bash
npm run start
```

Abrir `http://localhost:3000` y confirmar que la versión de producción se comporta igual que la de desarrollo.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "chore: fix accessibility, contrast and motion audit findings"
```

**Demo de Sprint 7:** Auditoría completa pasada, build de producción funcionando, app usable en móvil y solo con teclado.

---

## Estrategia de testing

| Nivel | Qué cubre | Cuándo corre |
|---|---|---|
| Unitario puro | `haversine`, `bearing`, `pointInPolygon`, `isInsideZone`, `routeDistanceMeters` | En cada tarea que los toca |
| Reducers | Los cuatro slices, incluyendo topes de buffer y casos de id desconocido | En cada tarea de slice |
| Simulador | `mockDataSource` con timers falsos: cadencia, forma del payload, limpieza al desconectar | Task 1.5 |
| Componentes | `StatusDot` (etiquetas accesibles); ampliable a `VehicleList` para estados vacío y de carga | Task 3.1 en adelante |
| Manual | Cada demo de sprint, más la auditoría de la Task 7.3 | Al cerrar cada sprint |

Lo que **no** se testea automáticamente en v1: el renderizado de Leaflet. jsdom no implementa las APIs de layout que Leaflet necesita, y montarlo produce tests frágiles que fallan por razones ajenas al código. Se verifica manualmente en las demos de sprint.

---

## Riesgos y trampas conocidas

| Riesgo | Señal | Mitigación |
|---|---|---|
| SSR rompe el build por Leaflet | `ReferenceError: window is not defined` en `npm run build` | Todo componente de mapa detrás de `dynamic` con `ssr: false`. Se verifica en Task 2.1 Step 5, no al final |
| Icono default de Leaflet roto | Marcadores invisibles o con imagen quebrada | Se usa `divIcon` desde el inicio (Task 2.2); nunca `L.Icon.Default` |
| `leaflet-draw` importado antes que `leaflet` | `L.Control.Draw is not a constructor` | El import de `leaflet` va primero en `GeofenceDrawLayer.tsx` |
| Re-renders a 1 Hz trabando la UI | React DevTools muestra parpadeo constante | Marcadores imperativos (Task 2.3) e ítems memoizados (Task 3.2). Se verifica en Task 2.3 Step 5 |
| Selector creando arrays nuevos en cada llamada | Re-render infinito o advertencia de `useSelector` | Todo selector derivado usa `createSelector` (Task 1.6) |
| El mapa se recentra en cada tick | La vista salta mientras el vehículo avanza | `lastFocused` ref en `useFocusSelected` (Task 3.4) |
| Memoria creciendo sin límite | La pestaña se ralentiza tras horas abierta | `HISTORY_CAP = 500` y `EVENT_CAP = 50`, ambos con test |
| Doble evento de geofence en el borde | Alertas repetidas al oscilar sobre el límite | `insideMap` solo emite cuando el flag cambia (Task 5.2). Si oscila demasiado en pruebas, agregar histéresis de 25 m al radio en `isInsideZone` |
| `@starting-style` sin soporte en navegador viejo | El toast aparece de golpe sin animar | Degradación aceptable: el toast sigue siendo legible y accesible |
| Tailwind v4 con sintaxis de v3 | Los colores del tema no aplican | Verificar la versión en `package.json` antes de escribir `@theme` (Global Constraints) |
| Recharts re-animando cada segundo | Gráfico parpadeando, CPU alta | `isAnimationActive={false}` (Task 6.2) |

---

## Plan de reversión

Cada tarea termina en un commit propio, así que revertir es acotado:

```bash
git log --oneline
git revert <sha>
```

Los sprints son independientes hacia atrás: revertir el Sprint 6 completo deja la app funcional sin telemetría. Revertir el Sprint 5 la deja funcional sin geofencing. El único orden obligatorio es que los Sprints 0 y 1 son cimientos de todo lo demás.

---

## Fases futuras (fuera de este plan)

1. **Backend real** — implementar `SocketDataSource` con la misma interfaz `TrackerDataSource`, y cambiar la rama en `createDataSource()`. Ningún componente ni slice se toca.
2. **Persistencia** — `getHistory` pasa de leer el ring buffer en memoria a consultar el servidor. La firma ya existe.
3. **Autenticación y vinculación de dispositivo** — login más una pantalla donde el usuario ingresa el `deviceId` de su rastreador. El campo ya existe en `Vehicle`.
4. **Hardware** — un ESP32 con módulo GPS que hace POST al backend. No afecta al frontend.
