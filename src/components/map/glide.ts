import { distanceM } from "@/lib/geo";
import type { LngLat } from "@/modules/geofences/domain";

const MAX_DURATION_MS = 15_000;
/** Farther than this between two reports is a correction or a lost stretch, not driving. */
const MAX_DISTANCE_M = 1_500;

export type Glide = { from: LngLat; to: LngLat; startedAt: number; duration: number };

/** How long a marker takes to travel between two reports; 0 means jump. */
export function glideDuration(from: LngLat, to: LngLat, betweenReportsMs: number): number {
  if (distanceM(from, to) > MAX_DISTANCE_M) return 0;
  return Math.min(Math.max(betweenReportsMs, 0), MAX_DURATION_MS);
}

export function glidePosition({ from, to, startedAt, duration }: Glide, now: number): LngLat {
  if (duration <= 0 || now >= startedAt + duration) return to;
  const done = Math.max(now - startedAt, 0) / duration;
  return [from[0] + (to[0] - from[0]) * done, from[1] + (to[1] - from[1]) * done];
}

export const prefersReducedMotion = (): boolean =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;
