/** [lng, lat], the GeoJSON order used everywhere in the app. */
export type LngLat = [number, number];

export type GeofenceArea =
  { shape: "CIRCLE"; center: LngLat; radiusM: number } | { shape: "POLYGON"; ring: LngLat[] };

export type GeofenceView = {
  id: string;
  name: string;
  area: GeofenceArea;
  onEnter: boolean;
  onExit: boolean;
  active: boolean;
  /** Empty means the whole fleet. */
  vehicleIds: string[];
};

export const GEOFENCE_LIMITS = {
  nameMax: 60,
  minRadiusM: 30,
  maxRadiusM: 50_000,
  minPoints: 3,
  maxPoints: 200,
  minAreaM2: 100,
};

const METRES_PER_DEGREE = 111_195;
const degreesToRadians = Math.PI / 180;

/** Six decimals is about 10 cm, and the precision the drawing library accepts. */
export const roundPoint = ([lng, lat]: LngLat): LngLat => [
  Math.round(lng * 1e6) / 1e6,
  Math.round(lat * 1e6) / 1e6,
];

/** Metres east and north of `origin`; accurate enough at the size of a geofence. */
function toMetres([lng, lat]: LngLat, origin: LngLat): LngLat {
  const eastScale = Math.cos(origin[1] * degreesToRadians);
  return [(lng - origin[0]) * METRES_PER_DEGREE * eastScale, (lat - origin[1]) * METRES_PER_DEGREE];
}

export function ringAreaM2(ring: LngLat[]): number {
  const points = ring.map((point) => toMetres(point, ring[0]!));
  let twice = 0;
  for (const [index, [x, y]] of points.entries()) {
    const [nextX, nextY] = points[(index + 1) % points.length]!;
    twice += x * nextY - nextX * y;
  }
  return Math.abs(twice) / 2;
}

const cross = (o: LngLat, a: LngLat, b: LngLat) =>
  (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);

const dot = (o: LngLat, a: LngLat, b: LngLat) =>
  (a[0] - o[0]) * (b[0] - o[0]) + (a[1] - o[1]) * (b[1] - o[1]);

/** For a point already known to be on the line through a and b. */
const isWithin = (p: LngLat, a: LngLat, b: LngLat) => dot(p, a, b) <= 0;

function segmentsTouch(a: LngLat, b: LngLat, c: LngLat, d: LngLat): boolean {
  const sides = [cross(a, b, c), cross(a, b, d), cross(c, d, a), cross(c, d, b)] as const;
  const [cSide, dSide, aSide, bSide] = sides;
  if (cSide * dSide < 0 && aSide * bSide < 0) return true;
  return (
    (cSide === 0 && isWithin(c, a, b)) ||
    (dSide === 0 && isWithin(d, a, b)) ||
    (aSide === 0 && isWithin(a, c, d)) ||
    (bSide === 0 && isWithin(b, c, d))
  );
}

/** True when the outline crosses or touches itself, repeats a point or folds back. */
export function isSelfIntersecting(ring: LngLat[]): boolean {
  const count = ring.length;
  const at = (index: number) => ring[(index + count) % count]!;
  for (let i = 0; i < count; i++) {
    const [previous, corner, next] = [at(i - 1), at(i), at(i + 1)];
    if (corner[0] === next[0] && corner[1] === next[1]) return true;
    if (cross(corner, previous, next) === 0 && dot(corner, previous, next) > 0) return true;
    // Edges that share a corner were checked above; compare only with the others.
    for (let j = i + 2; j < count; j++) {
      if ((j + 1) % count === i) continue;
      if (segmentsTouch(corner, next, at(j), at(j + 1))) return true;
    }
  }
  return false;
}

/** Why this area cannot be saved, in words for the user; null when it is fine. */
export function areaProblem(area: GeofenceArea): string | null {
  const { minRadiusM, maxRadiusM, minPoints, maxPoints, minAreaM2 } = GEOFENCE_LIMITS;
  if (area.shape === "CIRCLE") {
    const fits = area.radiusM >= minRadiusM && area.radiusM <= maxRadiusM;
    return fits ? null : "El radio debe estar entre 30 m y 50 km.";
  }
  const { ring } = area;
  if (ring.length < minPoints) return "El polígono necesita al menos 3 puntos.";
  if (ring.length > maxPoints) return "El polígono admite como máximo 200 puntos.";
  if (isSelfIntersecting(ring)) return "Los bordes del polígono se cruzan. Dibújalo de nuevo.";
  if (ringAreaM2(ring) < minAreaM2) return "El polígono es demasiado pequeño.";
  return null;
}

/** Centre and radius of a closed ring that is a circle, such as one dragged or resized on the map. */
export function fitCircle(closedRing: LngLat[]): { center: LngLat; radiusM: number } {
  const points = closedRing.slice(0, -1);
  const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
  const center = roundPoint([mean(points.map((p) => p[0])), mean(points.map((p) => p[1]))]);
  const radius = mean(points.map((point) => Math.hypot(...toMetres(point, center))));
  return { center, radiusM: Math.round(radius) };
}

const decimal = new Intl.NumberFormat("es-HN", { maximumFractionDigits: 1 });

export function formatSize(area: GeofenceArea): string {
  if (area.shape === "CIRCLE") {
    const { radiusM } = area;
    const radius =
      radiusM < 1000 ? `${Math.round(radiusM)} m` : `${decimal.format(radiusM / 1000)} km`;
    return `Radio de ${radius}`;
  }
  const squareMetres = ringAreaM2(area.ring);
  if (squareMetres < 10_000) return `Área de ${Math.round(squareMetres)} m²`;
  if (squareMetres < 1_000_000) return `Área de ${decimal.format(squareMetres / 10_000)} ha`;
  return `Área de ${decimal.format(squareMetres / 1_000_000)} km²`;
}

export function formatNotices({ onEnter, onExit }: { onEnter: boolean; onExit: boolean }): string {
  if (onEnter && onExit) return "Avisa al entrar y al salir";
  if (onEnter) return "Avisa al entrar";
  if (onExit) return "Avisa al salir";
  return "No genera avisos";
}
