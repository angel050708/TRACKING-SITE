import { describe, expect, it } from "vitest";
import {
  BATCH_SIZE,
  enqueue,
  MAX_QUEUE,
  nextBatch,
  outcomeOf,
  removeBatch,
  shouldRecord,
  toPosition,
  type QueuedPosition,
} from "./queue";

const at = (recordedAt: number, speedKmh?: number): QueuedPosition => ({
  lat: 14.08,
  lng: -87.19,
  recordedAt,
  ...(speedKmh !== undefined && { speedKmh }),
});

const fix = { latitude: 14, longitude: -87, accuracy: 8.4, speed: 10, heading: 90 };

describe("toPosition", () => {
  it("converts m/s to km/h", () => {
    expect(toPosition(fix, 1000.7, 71)).toEqual({
      lat: 14,
      lng: -87,
      recordedAt: 1001,
      accuracyM: 8,
      speedKmh: 36,
      heading: 90,
      battery: 71,
    });
  });

  it("leaves out speed, heading and battery it does not have", () => {
    const position = toPosition({ ...fix, speed: null, heading: NaN }, 1000);
    expect(position).not.toHaveProperty("speedKmh");
    expect(position).not.toHaveProperty("heading");
    expect(position).not.toHaveProperty("battery");
  });
});

describe("shouldRecord", () => {
  it("records the first point", () => {
    expect(shouldRecord(null, at(0, 0))).toBe(true);
  });

  it("waits 3 s while moving and 30 s while still", () => {
    expect(shouldRecord(at(0), at(2_999, 40))).toBe(false);
    expect(shouldRecord(at(0), at(3_000, 40))).toBe(true);
    expect(shouldRecord(at(0), at(29_999, 0))).toBe(false);
    expect(shouldRecord(at(0), at(30_000, 0))).toBe(true);
  });

  it("works out movement from the distance when there is no speed", () => {
    expect(shouldRecord(at(0), { ...at(5_000), lat: 14.081 })).toBe(true);
    expect(shouldRecord(at(0), at(5_000))).toBe(false);
  });
});

describe("queue", () => {
  it("drops the oldest points beyond the limit", () => {
    let queue: QueuedPosition[] = Array.from({ length: MAX_QUEUE }, (_, i) => at(i));
    queue = enqueue(queue, at(MAX_QUEUE));
    expect(queue).toHaveLength(MAX_QUEUE);
    expect(queue[0]!.recordedAt).toBe(1);
  });

  it("removes exactly what was sent, even if the queue changed meanwhile", () => {
    const queue = Array.from({ length: BATCH_SIZE + 2 }, (_, i) => at(i));
    const batch = nextBatch(queue);
    expect(batch).toHaveLength(BATCH_SIZE);
    const changed = [...queue.slice(3), at(9_999)];
    expect(removeBatch(changed, batch).map((p) => p.recordedAt)).toEqual([500, 501, 9_999]);
  });

  it("forgets points only after a 200 or a 400", () => {
    expect(outcomeOf(200)).toBe("sent");
    expect(outcomeOf(400)).toBe("rejected");
    expect(outcomeOf(401)).toBe("revoked");
    expect(outcomeOf(429)).toBe("retry");
    expect(outcomeOf(500)).toBe("retry");
  });
});
