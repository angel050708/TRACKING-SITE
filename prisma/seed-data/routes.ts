import { bearing, distanceM } from "../../src/lib/geo";
import type { LngLat } from "../../src/modules/geofences/domain";
import data from "./routes.json";

// Real streets from OSRM, fetched once. Every route starts at the depot.

export type Path = { points: LngLat[]; length: number; marks: number[] };

export const DEPOT = data[0]!.points[0] as LngLat;

export function toPath(points: LngLat[]): Path {
  const marks = [0];
  for (let i = 1; i < points.length; i++) {
    marks.push(marks[i - 1]! + distanceM(points[i - 1]!, points[i]!));
  }
  return { points, marks, length: marks.at(-1)! };
}

export function routePath(name: string, direction: "out" | "back" | "loop"): Path {
  const route = data.find((r) => r.name === name);
  if (!route) throw new Error(`Unknown route ${name}`);
  const out = route.points as LngLat[];
  const back = [...out].reverse();
  return toPath({ out, back, loop: [...out, ...back] }[direction]);
}

/** Position and direction of travel `metres` from the start of the path. */
export function pointAt({ points, marks, length }: Path, metres: number) {
  const target = Math.min(Math.max(metres, 0), length);
  const found = marks.findIndex((mark) => mark > target);
  const next = found === -1 ? points.length - 1 : found;
  const [a, b] = [points[next - 1]!, points[next]!];
  const span = marks[next]! - marks[next - 1]!;
  const share = span ? (target - marks[next - 1]!) / span : 0;
  return {
    lng: a[0] + (b[0] - a[0]) * share,
    lat: a[1] + (b[1] - a[1]) * share,
    heading: Math.round(bearing(a, b)) % 360,
  };
}

/** How far along the path its point closest to `place` is. */
export function metresNearest(path: Path, place: LngLat): number {
  let best = 0;
  let bestDistance = Infinity;
  for (let metres = 0; metres <= path.length; metres += 20) {
    const { lng, lat } = pointAt(path, metres);
    const distance = distanceM(place, [lng, lat]);
    if (distance < bestDistance) [best, bestDistance] = [metres, distance];
  }
  return best;
}
