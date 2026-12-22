import type { GeofenceArea, LngLat } from "@/modules/geofences/domain";

const EARTH_RADIUS_M = 6_371_000;
const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
const toDegrees = (radians: number) => (radians * 180) / Math.PI;

/** Great-circle distance in metres. */
export function distanceM([lngA, latA]: LngLat, [lngB, latB]: LngLat): number {
  const dLat = toRadians(latB - latA);
  const dLng = toRadians(lngB - lngA);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(latA)) * Math.cos(toRadians(latB)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Direction of travel in degrees, 0 = north, clockwise, always in [0, 360). */
export function bearing([lngA, latA]: LngLat, [lngB, latB]: LngLat): number {
  const dLng = toRadians(lngB - lngA);
  const y = Math.sin(dLng) * Math.cos(toRadians(latB));
  const x =
    Math.cos(toRadians(latA)) * Math.sin(toRadians(latB)) -
    Math.sin(toRadians(latA)) * Math.cos(toRadians(latB)) * Math.cos(dLng);
  return (toDegrees(Math.atan2(y, x)) + 360) % 360;
}

/** Ray casting; `ring` is open (its last point is not a copy of the first). */
function isInsideRing([x, y]: LngLat, ring: LngLat[]): boolean {
  let inside = false;
  let [previousX, previousY] = ring.at(-1) ?? [0, 0];
  for (const [cornerX, cornerY] of ring) {
    const crosses =
      cornerY > y !== previousY > y &&
      x < ((previousX - cornerX) * (y - cornerY)) / (previousY - cornerY) + cornerX;
    if (crosses) inside = !inside;
    [previousX, previousY] = [cornerX, cornerY];
  }
  return inside;
}

export function isInside(point: LngLat, area: GeofenceArea): boolean {
  if (area.shape === "CIRCLE") return distanceM(point, area.center) <= area.radiusM;
  return area.ring.length >= 3 && isInsideRing(point, area.ring);
}
