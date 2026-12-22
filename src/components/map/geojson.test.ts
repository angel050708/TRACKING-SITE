import { describe, expect, it } from "vitest";
import { distanceM } from "@/lib/geo";
import type { LngLat } from "@/modules/geofences/domain";
import { boundsOf, circleRing } from "./geojson";

describe("circleRing", () => {
  const center: LngLat = [-87.2, 14.08];

  it("keeps every corner at the radius", () => {
    for (const corner of circleRing(center, 750)) {
      expect(distanceM(center, corner)).toBeCloseTo(750, -1);
    }
  });

  it("closes the ring", () => {
    const ring = circleRing(center, 100, 8);
    expect(ring).toHaveLength(9);
    expect(ring.at(-1)).toEqual(ring[0]);
  });
});

describe("boundsOf", () => {
  it("returns the corners that contain every point", () => {
    expect(
      boundsOf([
        [-87.1, 14.2],
        [-87.3, 14.1],
      ]),
    ).toEqual([
      [-87.3, 14.1],
      [-87.1, 14.2],
    ]);
  });

  it("is null without points", () => {
    expect(boundsOf([])).toBeNull();
  });
});
