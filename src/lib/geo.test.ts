import { describe, expect, it } from "vitest";
import type { LngLat } from "@/modules/geofences/domain";
import { bearing, distanceM, isInside } from "./geo";

const toncontin: LngLat = [-87.2172, 14.0609];

describe("distanceM", () => {
  it("measures one degree of latitude as about 111 km", () => {
    expect(distanceM([-87, 14], [-87, 15])).toBeCloseTo(111_195, -2);
  });
  it("is zero for the same point", () => {
    expect(distanceM(toncontin, toncontin)).toBe(0);
  });
});

describe("bearing", () => {
  it.each([
    [[0, 1], 0],
    [[1, 0], 90],
    [[0, -1], 180],
    [[-1, 0], 270],
  ] as [LngLat, number][])("towards %j is %i degrees", (to, expected) => {
    expect(bearing([0, 0], to)).toBeCloseTo(expected, 5);
  });
});

describe("isInside", () => {
  const circle = { shape: "CIRCLE", center: toncontin, radiusM: 500 } as const;
  const lShape: LngLat[] = [
    [0, 0],
    [4, 0],
    [4, 1],
    [1, 1],
    [1, 4],
    [0, 4],
  ];

  it("uses the radius for circles", () => {
    expect(isInside([-87.2172, 14.065], circle)).toBe(true); // about 456 m north
    expect(isInside([-87.2172, 14.066], circle)).toBe(false); // about 567 m north
  });
  it("handles concave polygons", () => {
    expect(isInside([0.5, 3], { shape: "POLYGON", ring: lShape })).toBe(true);
    expect(isInside([3, 3], { shape: "POLYGON", ring: lShape })).toBe(false);
  });
  it("treats a degenerate polygon as empty", () => {
    expect(isInside([0, 0], { shape: "POLYGON", ring: [toncontin] })).toBe(false);
  });
});
