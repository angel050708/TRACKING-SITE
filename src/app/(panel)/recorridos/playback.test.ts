import { describe, expect, it } from "vitest";
import type { TrackPoint } from "@/modules/tracking/types";
import { parseDay, playbackStep, positionAt, splitAtGaps, trackRuns } from "./playback";

const MINUTE = 60_000;
const point = (minute: number, lng: number, speedKmh = 40): TrackPoint => ({
  t: minute * MINUTE,
  lng,
  lat: 0,
  speedKmh,
  heading: null,
});
const points = [point(0, 0, 20), point(2, 2, 40), point(30, 10, 90), point(31, 11, 90)];

describe("positionAt", () => {
  it("interpolates between two points", () => {
    expect(positionAt(points, MINUTE)).toMatchObject({ lng: 1, speedKmh: 30, moving: true });
    expect(positionAt(points, MINUTE)?.heading).toBeCloseTo(90);
  });

  it("stays put inside a gap instead of crossing it", () => {
    expect(positionAt(points, 15 * MINUTE)).toMatchObject({ lng: 2, speedKmh: 0, moving: false });
  });

  it("is null before the first point and holds the last one afterwards", () => {
    expect(positionAt(points, -1)).toBeNull();
    expect(positionAt(points, 99 * MINUTE)).toMatchObject({ lng: 11 });
    expect(positionAt([], 0)).toBeNull();
  });
});

describe("playbackStep", () => {
  const drives = [
    { from: 0, to: 100 },
    { from: 1000, to: 1100 },
  ];

  it("advances while driving", () => {
    expect(playbackStep(drives, 10, 20)).toEqual({ at: 30, done: false });
  });

  it("jumps over stops and over the wait before the first drive", () => {
    expect(playbackStep(drives, 90, 20)).toEqual({ at: 1000, done: false });
    expect(playbackStep(drives, -500, 20)).toEqual({ at: 0, done: false });
  });

  it("finishes at the end of the last drive", () => {
    expect(playbackStep(drives, 1090, 20)).toEqual({ at: 1100, done: true });
  });
});

describe("track lines", () => {
  it("breaks at gaps of more than ten minutes", () => {
    expect(splitAtGaps(points).map((segment) => segment.length)).toEqual([2, 2]);
  });

  it("separates the stretches above the speed limit", () => {
    const fast = [point(0, 0), point(1, 1), point(2, 2, 80), point(3, 3, 85), point(4, 4)];
    expect(trackRuns(fast, 60).map((run) => [run.over, run.coordinates.length])).toEqual([
      [false, 2],
      [true, 3],
      [false, 2],
    ]);
  });
});

describe("parseDay", () => {
  it.each([undefined, "ayer", "2026-02-31", "2027-01-01", "2026-13-01"])(
    "falls back to today for %j",
    (value) => {
      expect(parseDay(value, "2026-12-21")).toBe("2026-12-21");
    },
  );

  it("keeps a past day", () => {
    expect(parseDay("2026-12-19", "2026-12-21")).toBe("2026-12-19");
  });
});
