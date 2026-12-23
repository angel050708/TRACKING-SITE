import { describe, expect, it } from "vitest";
import {
  batchSize,
  outcomeOf,
  shouldRecord,
  toPosition,
  type Fix,
  type QueuedPosition,
} from "./queue";

const at = (recordedAt: number, speedKmh?: number): QueuedPosition => ({
  lat: 14.08,
  lng: -87.19,
  recordedAt,
  ...(speedKmh !== undefined && { speedKmh }),
});

const fix: Fix = { latitude: 14, longitude: -87, accuracy: 8.4, speed: 10, heading: 90 };

describe("toPosition", () => {
  it("converts m/s to km/h and cuts the time to the second", () => {
    expect(toPosition(fix, 1999.7, null, 71)).toEqual({
      lat: 14,
      lng: -87,
      recordedAt: 1000,
      accuracyM: 8,
      speedKmh: 36,
      heading: 90,
      battery: 71,
    });
  });

  it("leaves out what the phone does not know", () => {
    const position = toPosition({ ...fix, accuracy: null, speed: null, heading: NaN }, 1000, null);
    expect(position).toEqual({ lat: 14, lng: -87, recordedAt: 1000 });
  });

  it("leaves out values that would make the server refuse the whole batch", () => {
    const absurd = { ...fix, speed: 500, heading: -1, accuracy: -1 };
    expect(toPosition(absurd, 1000, null, -100)).toEqual({ lat: 14, lng: -87, recordedAt: 1000 });
  });

  it("keeps a zero speed when parked and drops it when the distance says otherwise", () => {
    const zero: Fix = { latitude: 14.08, longitude: -87.19, accuracy: 20, speed: 0, heading: 0 };
    expect(toPosition(zero, 30_000, at(0)).speedKmh).toBe(0);
    expect(toPosition({ ...zero, latitude: 14.09 }, 30_000, at(0))).not.toHaveProperty("speedKmh");
  });
});

describe("shouldRecord", () => {
  it("records the first point", () => {
    expect(shouldRecord(null, at(0, 0))).toBe(true);
  });

  it("waits 3 s while moving and 30 s while still", () => {
    expect(shouldRecord(at(0), at(2_000, 40))).toBe(false);
    expect(shouldRecord(at(0), at(3_000, 40))).toBe(true);
    expect(shouldRecord(at(0), at(29_000, 0))).toBe(false);
    expect(shouldRecord(at(0), at(30_000, 0))).toBe(true);
  });

  it("keeps a point that arrives late", () => {
    expect(shouldRecord(at(60_000), at(45_000, 40))).toBe(true);
    expect(shouldRecord(at(60_000), at(58_000, 40))).toBe(false);
  });

  it("works out movement from the distance when there is no speed", () => {
    expect(shouldRecord(at(0), { ...at(5_000), lat: 14.081 })).toBe(true);
    expect(shouldRecord(at(0), at(5_000))).toBe(false);
  });
});

it("sends smaller batches after each failure", () => {
  expect([0, 1, 2, 9].map(batchSize)).toEqual([500, 250, 125, 50]);
});

it("forgets points only after a 200 or a 400", () => {
  expect(outcomeOf(200)).toBe("sent");
  expect(outcomeOf(400)).toBe("rejected");
  expect(outcomeOf(401)).toBe("revoked");
  expect(outcomeOf(429)).toBe("retry");
  expect(outcomeOf(500)).toBe("retry");
});
