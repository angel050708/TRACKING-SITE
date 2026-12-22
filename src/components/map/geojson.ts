import { distanceM } from "@/lib/geo";
import type { GeofenceArea, LngLat } from "@/modules/geofences/domain";

const METRES_PER_DEGREE = distanceM([0, 0], [0, 1]);

/** A circle as a closed polygon ring, which is all GeoJSON can draw. */
export function circleRing(center: LngLat, radiusM: number, steps = 64): LngLat[] {
  const [lng, lat] = center;
  const latRadius = radiusM / METRES_PER_DEGREE;
  const lngRadius = latRadius / Math.cos((lat * Math.PI) / 180);
  const ring = Array.from({ length: steps }, (_, step): LngLat => {
    const angle = (step / steps) * 2 * Math.PI;
    return [lng + lngRadius * Math.cos(angle), lat + latRadius * Math.sin(angle)];
  });
  return [...ring, ring[0]!];
}

/** An area as a closed ring, for drawing and framing it. */
export const areaRing = (area: GeofenceArea): LngLat[] =>
  area.shape === "CIRCLE" ? circleRing(area.center, area.radiusM) : [...area.ring, area.ring[0]!];

/** South-west and north-east corners, as `map.fitBounds` takes them. */
export function boundsOf(points: LngLat[]): [LngLat, LngLat] | null {
  if (points.length === 0) return null;
  const lngs = points.map(([lng]) => lng);
  const lats = points.map(([, lat]) => lat);
  return [
    [Math.min(...lngs), Math.min(...lats)],
    [Math.max(...lngs), Math.max(...lats)],
  ];
}
