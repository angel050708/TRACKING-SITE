// The phone's outbox: what gets recorded, what waits for signal and when it may be forgotten. Pure.
import { distanceM } from "@/lib/geo";

export const MAX_QUEUE = 5000;
export const BATCH_SIZE = 500;
const MOVING_EVERY_MS = 3_000;
export const STILL_EVERY_MS = 30_000;
const MOVING_FROM_KMH = 5;

export type QueuedPosition = {
  lat: number;
  lng: number;
  recordedAt: number;
  speedKmh?: number;
  heading?: number;
  accuracyM?: number;
  battery?: number;
};

/** What the browser's geolocation gives; `speed` is in m/s. */
export type Fix = {
  latitude: number;
  longitude: number;
  accuracy: number;
  speed: number | null;
  heading: number | null;
};

const isNumber = (value: number | null): value is number => Number.isFinite(value);

export function toPosition(fix: Fix, at: number, battery?: number): QueuedPosition {
  return {
    lat: fix.latitude,
    lng: fix.longitude,
    recordedAt: Math.round(at),
    accuracyM: Math.round(fix.accuracy),
    ...(isNumber(fix.speed) && fix.speed >= 0 && { speedKmh: Math.round(fix.speed * 36) / 10 }),
    ...(isNumber(fix.heading) && { heading: Math.round(fix.heading) % 360 }),
    ...(battery !== undefined && { battery }),
  };
}

/** From the previous point when the device reports no speed; jitter within the accuracy is not movement. */
function isMoving(previous: QueuedPosition, next: QueuedPosition): boolean {
  if (next.speedKmh !== undefined) return next.speedKmh >= MOVING_FROM_KMH;
  const metres = distanceM([previous.lng, previous.lat], [next.lng, next.lat]);
  const hours = (next.recordedAt - previous.recordedAt) / 3_600_000;
  return metres > (next.accuracyM ?? 0) && metres / 1000 / hours >= MOVING_FROM_KMH;
}

/** At most one position every 3 s while moving and one every 30 s while still. */
export function shouldRecord(previous: QueuedPosition | null, next: QueuedPosition): boolean {
  if (!previous) return true;
  const elapsed = next.recordedAt - previous.recordedAt;
  return elapsed >= (isMoving(previous, next) ? MOVING_EVERY_MS : STILL_EVERY_MS);
}

/** When full, the oldest points go: where the vehicle is now matters most. */
export const enqueue = (queue: QueuedPosition[], position: QueuedPosition): QueuedPosition[] =>
  [...queue, position].slice(-MAX_QUEUE);

export const nextBatch = (queue: QueuedPosition[]): QueuedPosition[] => queue.slice(0, BATCH_SIZE);

/** By time, not by count: the queue may have dropped old points while the batch was travelling. */
export function removeBatch(queue: QueuedPosition[], batch: QueuedPosition[]): QueuedPosition[] {
  const sent = new Set(batch.map((position) => position.recordedAt));
  return queue.filter((position) => !sent.has(position.recordedAt));
}

export type SendOutcome = "sent" | "rejected" | "revoked" | "retry";

/** A rejected batch is dropped too: it would be refused forever and block everything behind it. */
export function outcomeOf(status: number): SendOutcome {
  if (status === 200) return "sent";
  if (status === 400) return "rejected";
  return status === 401 ? "revoked" : "retry";
}
