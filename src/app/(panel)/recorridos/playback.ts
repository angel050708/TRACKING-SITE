import { bearing } from "@/lib/geo";
import { addDays, dayStart } from "@/lib/time";
import type { LngLat } from "@/modules/geofences/domain";
import type { DayStripData, TrackPoint, TripView } from "@/modules/tracking/types";

/** Points farther apart than this are not connected: nobody knows where the vehicle went. */
export const GAP_MS = 10 * 60_000;

/** Same threshold as the tracking engine. */
const MOVING_FROM_KMH = 5;

export type PlayedPosition = {
  lng: number;
  lat: number;
  speedKmh: number;
  heading: number | null;
  moving: boolean;
};

export function splitAtGaps(points: TrackPoint[]): TrackPoint[][] {
  const segments: TrackPoint[][] = [];
  for (const point of points) {
    const segment = segments.at(-1);
    if (segment && point.t - segment.at(-1)!.t <= GAP_MS) segment.push(point);
    else segments.push([point]);
  }
  return segments;
}

/** Index of the last point at or before `at`, or -1. */
function indexAt(points: TrackPoint[], at: number): number {
  let low = 0;
  let high = points.length - 1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if (points[middle]!.t <= at) low = middle + 1;
    else high = middle - 1;
  }
  return high;
}

/** Where the vehicle was at a moment; null before its first position. */
export function positionAt(points: TrackPoint[], at: number): PlayedPosition | null {
  const index = indexAt(points, at);
  const from = points[index];
  if (!from) return null;
  const to = points[index + 1];
  // After the last point or inside a gap the vehicle stays where it was last seen.
  if (!to || to.t - from.t > GAP_MS) {
    const { lng, lat, heading } = from;
    const speedKmh = at === from.t ? from.speedKmh : 0;
    return { lng, lat, heading, speedKmh, moving: speedKmh >= MOVING_FROM_KMH };
  }
  const done = (at - from.t) / (to.t - from.t);
  const speedKmh = from.speedKmh + (to.speedKmh - from.speedKmh) * done;
  const moved = from.lng !== to.lng || from.lat !== to.lat;
  return {
    lng: from.lng + (to.lng - from.lng) * done,
    lat: from.lat + (to.lat - from.lat) * done,
    heading: from.heading ?? (moved ? bearing([from.lng, from.lat], [to.lng, to.lat]) : null),
    speedKmh,
    moving: speedKmh >= MOVING_FROM_KMH,
  };
}

/**
 * The next moment of playback. Time outside the driving intervals is skipped, so nobody waits
 * through a stop; `done` once the last drive has finished.
 */
export function playbackStep(
  drives: DayStripData["drives"],
  at: number,
  elapsedMs: number,
): { at: number; done: boolean } {
  const next = at + elapsedMs;
  const drive = drives.find(({ to }) => next < to);
  if (drive) return { at: Math.max(next, drive.from), done: false };
  return { at: drives.at(-1)?.to ?? at, done: true };
}

export type TrackRun = { over: boolean; coordinates: LngLat[] };

/** The track as lines to draw: broken at gaps and wherever it crosses the speed limit. */
export function trackRuns(points: TrackPoint[], limitKmh: number): TrackRun[] {
  return splitAtGaps(points).flatMap((segment) => {
    const runs: TrackRun[] = [];
    for (let index = 1; index < segment.length; index++) {
      const from = segment[index - 1]!;
      const to = segment[index]!;
      const over = to.speedKmh > limitKmh;
      const run = runs.at(-1);
      if (run?.over === over) run.coordinates.push([to.lng, to.lat]);
      else
        runs.push({
          over,
          coordinates: [
            [from.lng, from.lat],
            [to.lng, to.lat],
          ],
        });
    }
    return runs;
  });
}

export const tripPoints = (points: TrackPoint[], { startedAt, endedAt }: TripView): TrackPoint[] =>
  points.filter(({ t }) => t >= startedAt && t <= (endedAt ?? Infinity));

/** The day asked for in the URL, or today if it is missing, impossible or in the future. */
export function parseDay(value: unknown, today: string): string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return today;
  const real = !Number.isNaN(dayStart(value)) && addDays(value, 0) === value;
  return real && value <= today ? value : today;
}
