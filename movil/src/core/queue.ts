// The phone's outbox: what gets recorded, what waits for signal and when it may be forgotten. Pure.
// Same rules as src/components/tracker/queue.ts in the panel; change both together.

export const MAX_QUEUE = 50_000;
/** The server ignores anything older. */
export const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
export const BATCH_SIZE = 500;
const MIN_BATCH_SIZE = 50;
const MOVING_EVERY_MS = 3_000;
const STILL_EVERY_MS = 30_000;
export const MOVING_FROM_KMH = 5;
/** What the server accepts: one absurd value would make it refuse the whole batch. */
const MAX_SPEED_KMH = 400;
const EARTH_RADIUS_M = 6_371_000;

export type QueuedPosition = {
  lat: number;
  lng: number;
  recordedAt: number;
  speedKmh?: number;
  heading?: number;
  accuracyM?: number;
  battery?: number;
};

/** What expo-location gives; `speed` is in m/s. */
export type Fix = {
  latitude: number;
  longitude: number;
  accuracy: number | null;
  speed: number | null;
  heading: number | null;
};

const within = (value: number | null | undefined, max: number): value is number =>
  typeof value === "number" && value >= 0 && value <= max;

function distanceM(a: QueuedPosition, b: QueuedPosition): number {
  const radians = (degrees: number) => (degrees * Math.PI) / 180;
  const h =
    Math.sin(radians(b.lat - a.lat) / 2) ** 2 +
    Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.sin(radians(b.lng - a.lng) / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** From the previous point when the device reports no speed; jitter within the accuracy is not movement. */
function isMoving(previous: QueuedPosition, next: QueuedPosition): boolean {
  if (next.speedKmh !== undefined) return next.speedKmh >= MOVING_FROM_KMH;
  const metres = distanceM(previous, next);
  const hours = Math.abs(next.recordedAt - previous.recordedAt) / 3_600_000;
  return metres > (next.accuracyM ?? 0) && metres / 1000 / hours >= MOVING_FROM_KMH;
}

/**
 * `recordedAt` is cut to the second, as the server does: it is the key of the queue there and here.
 * Android says speed 0 and heading 0 both when parked and when it does not know them (a fix from
 * Wi-Fi or antennas), so a zero that contradicts the distance covered is left out.
 */
export function toPosition(
  fix: Fix,
  at: number,
  previous: QueuedPosition | null,
  battery?: number,
): QueuedPosition {
  const position: QueuedPosition = {
    lat: fix.latitude,
    lng: fix.longitude,
    recordedAt: Math.floor(at / 1000) * 1000,
    ...(within(fix.accuracy, Number.MAX_VALUE) && { accuracyM: Math.round(fix.accuracy) }),
    ...(within(battery, 100) && { battery: Math.round(battery) }),
  };
  if (fix.speed === 0 && fix.heading === 0) {
    const speedIsUnknown = previous !== null && isMoving(previous, position);
    return speedIsUnknown ? position : { ...position, speedKmh: 0 };
  }
  const speedKmh = fix.speed === null ? null : Math.round(fix.speed * 36) / 10;
  return {
    ...position,
    ...(within(speedKmh, MAX_SPEED_KMH) && { speedKmh }),
    ...(within(fix.heading, 360) && { heading: Math.round(fix.heading) % 360 }),
  };
}

/**
 * At most one position every 3 s while moving and one every 30 s while still. In either direction:
 * Android may deliver a batch late, and the phone's clock may be set back.
 */
export function shouldRecord(previous: QueuedPosition | null, next: QueuedPosition): boolean {
  if (!previous) return true;
  const elapsed = Math.abs(next.recordedAt - previous.recordedAt);
  return elapsed >= (isMoving(previous, next) ? MOVING_EVERY_MS : STILL_EVERY_MS);
}

/** Smaller after each failure: on a very slow network a full batch would time out forever. */
export const batchSize = (failures: number): number =>
  Math.max(MIN_BATCH_SIZE, Math.floor(BATCH_SIZE / 2 ** failures));

export type SendOutcome = "sent" | "rejected" | "revoked" | "retry";

/** A rejected point is dropped: it would be refused forever and block everything behind it. */
export function outcomeOf(status: number): SendOutcome {
  if (status === 200) return "sent";
  if (status === 400) return "rejected";
  return status === 401 ? "revoked" : "retry";
}
