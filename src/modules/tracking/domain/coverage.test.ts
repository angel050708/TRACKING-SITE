import { describe, expect, it } from "vitest";
import { coverage, type CoveragePoint } from "./coverage";

const MINUTE = 60_000;
/** 0.01 degrees of latitude is about 1.1 km. */
const at = (minute: number, lat: number, speedKmh = 40): CoveragePoint => ({
  lat,
  lng: -87.2,
  speedKmh,
  recordedAt: minute * MINUTE,
});

describe("coverage", () => {
  it("is complete when every minute has a point", () => {
    const points = Array.from({ length: 11 }, (_, i) => at(i, 14 + i * 0.005));
    expect(coverage(points, 0, 10 * MINUTE)).toMatchObject({
      percent: 100,
      gaps: [],
      verdict: "pass",
    });
  });

  it("counts the minutes needed to cover the distance of a gap", () => {
    // 5.56 km without points: at 30 km/h, about 11 minutes.
    const result = coverage([at(0, 14), at(20, 14.05)], 0, 20 * MINUTE);
    expect(result.missedMinutes).toBeCloseTo(11.1, 1);
    expect(result.gaps).toHaveLength(1);
  });

  it("never misses more minutes than the gap lasted", () => {
    expect(coverage([at(0, 14), at(3, 14.05)], 0, 3 * MINUTE).missedMinutes).toBe(3);
  });

  it("does not blame a gap in which the vehicle stayed put", () => {
    const result = coverage([at(0, 14, 0), at(60, 14.0002, 0)], 0, 60 * MINUTE);
    expect(result).toMatchObject({
      percent: null,
      missedMinutes: 0,
      verdict: "stillVehicle",
    });
    expect(result.gaps).toHaveLength(1);
  });

  it("fails when points stopped arriving before the end, however good the start was", () => {
    const points = Array.from({ length: 11 }, (_, i) => at(i, 14 + i * 0.005));
    const { gaps, percent, verdict } = coverage(points, 0, 30 * MINUTE);
    expect(gaps).toEqual([{ from: 10 * MINUTE, to: 30 * MINUTE, distanceM: 0 }]);
    expect({ percent, verdict }).toEqual({ percent: 100, verdict: "fail" });
  });

  it("asks for a look at a long silence that ended where it began", () => {
    const before = Array.from({ length: 11 }, (_, i) => at(i, 14 + i * 0.005));
    const after = Array.from({ length: 11 }, (_, i) => at(25 + i, 14.05 + i * 0.005));
    expect(coverage([...before, ...after], 0, 35 * MINUTE).verdict).toBe("review");
  });
});
