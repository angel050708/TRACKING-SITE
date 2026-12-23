import { distanceM } from "@/lib/geo";

// How much of a drive reached the office: the closing test of the driver app.

const MINUTE = 60_000;
const MOVING_FROM_KMH = 5;
/** Closer than this, both ends of a gap are the same place seen through GPS noise. */
const MOVED_M = 100;
/** Straight-line pace assumed while nothing arrived; slow on purpose, so losses are not played down. */
const UNSEEN_KMH = 30;
const REQUIRED_PERCENT = 95;
/** A shift takes a moment to get its first location. */
const EDGE_MS = 3 * MINUTE;
/** The office calls it "Sin señal" from here on. */
const LONG_GAP_MS = 5 * MINUTE;

export type CoveragePoint = { lat: number; lng: number; speedKmh: number; recordedAt: number };
export type Gap = { from: number; to: number; distanceM: number };
/** `review`: a long silence that ended where it began, which may hide a round trip. */
export type Verdict = "pass" | "fail" | "review" | "stillVehicle";
export type Coverage = {
  movingMinutes: number;
  /** Minutes the vehicle must have been moving, judging by how far it got, without any point. */
  missedMinutes: number;
  /** 0 to 100, or null when the vehicle did not move. */
  percent: number | null;
  /** Over a minute long, longest first. */
  gaps: Gap[];
  verdict: Verdict;
};

/** `points` sorted by time. Nothing at the start or the end of the window is a gap too. */
export function coverage(points: CoveragePoint[], from: number, to: number): Coverage {
  const moving = new Set(
    points
      .filter((point) => point.speedKmh >= MOVING_FROM_KMH)
      .map((point) => Math.floor(point.recordedAt / MINUTE)),
  );
  const gaps: Gap[] = [];
  let missedMinutes = 0;
  let silentEdge = false;
  let unexplained = false;
  for (let i = 0; i <= points.length; i++) {
    const before = points[i - 1];
    const after = points[i];
    const start = before?.recordedAt ?? from;
    const end = after?.recordedAt ?? to;
    if (end - start <= MINUTE) continue;
    const distance =
      before && after ? distanceM([before.lng, before.lat], [after.lng, after.lat]) : 0;
    gaps.push({ from: start, to: end, distanceM: distance });
    if (!before || !after) silentEdge ||= end - start > EDGE_MS;
    if (distance < MOVED_M) {
      unexplained ||= end - start > LONG_GAP_MS;
      continue;
    }
    const needed = (distance / 1000 / UNSEEN_KMH) * 60;
    missedMinutes += Math.min((end - start) / MINUTE, Math.max(1, needed));
  }
  const total = moving.size + missedMinutes;
  const percent = total === 0 ? null : (moving.size / total) * 100;
  let verdict: Verdict = "pass";
  if (silentEdge || (percent !== null && percent < REQUIRED_PERCENT)) verdict = "fail";
  else if (percent === null) verdict = "stillVehicle";
  else if (unexplained) verdict = "review";
  return {
    movingMinutes: moving.size,
    missedMinutes,
    percent,
    verdict,
    gaps: gaps.sort((a, b) => b.to - b.from - (a.to - a.from)),
  };
}
