import { describe, expect, it } from "vitest";
import { circleRing } from "@/components/map/geojson";
import {
  areaProblem,
  fitCircle,
  formatSize,
  isSelfIntersecting,
  ringAreaM2,
  type LngLat,
} from "./domain";

const square: LngLat[] = [
  [-87.2, 14.08],
  [-87.199, 14.08],
  [-87.199, 14.081],
  [-87.2, 14.081],
];
const bowTie: LngLat[] = [square[0]!, square[2]!, square[1]!, square[3]!];

describe("isSelfIntersecting", () => {
  it("accepts simple outlines, also concave ones", () => {
    expect(isSelfIntersecting(square)).toBe(false);
    const arrow: LngLat[] = [
      [0, 0],
      [2, 1],
      [0, 2],
      [1, 1],
    ];
    expect(isSelfIntersecting(arrow)).toBe(false);
  });

  it("rejects crossings, repeated points, spikes and straight lines", () => {
    expect(isSelfIntersecting(bowTie)).toBe(true);
    expect(isSelfIntersecting([...square, square[3]!])).toBe(true);
    const spike: LngLat[] = [
      [0, 0],
      [4, 0],
      [2, 0],
      [2, 2],
    ];
    expect(isSelfIntersecting(spike)).toBe(true);
    const line: LngLat[] = [
      [0, 0],
      [1, 0],
      [2, 0],
    ];
    expect(isSelfIntersecting(line)).toBe(true);
  });

  it("rejects an outline that touches itself at a corner", () => {
    const touching: LngLat[] = [
      [0, 0],
      [4, 0],
      [4, 4],
      [2, 0],
      [0, 4],
    ];
    expect(isSelfIntersecting(touching)).toBe(true);
  });
});

describe("areaProblem", () => {
  const circle = (radiusM: number) => areaProblem({ shape: "CIRCLE", center: square[0]!, radiusM });
  const polygon = (ring: LngLat[]) => areaProblem({ shape: "POLYGON", ring });

  it("limits the radius to 30 m - 50 km", () => {
    expect(circle(29)).toMatch("radio");
    expect(circle(30)).toBeNull();
    expect(circle(50_000)).toBeNull();
    expect(circle(50_001)).toMatch("radio");
    expect(circle(Number.NaN)).toMatch("radio");
  });

  it("checks points, crossings and area", () => {
    expect(polygon(square)).toBeNull();
    expect(polygon(square.slice(0, 2))).toMatch("3 puntos");
    expect(polygon(circleRing(square[0]!, 500, 201).slice(0, -1))).toMatch("200 puntos");
    expect(polygon(bowTie)).toMatch("cruzan");
    expect(
      polygon([
        [0, 0],
        [0.00001, 0],
        [0, 0.00001],
      ]),
    ).toMatch("pequeño");
  });
});

it("measures area in square metres", () => {
  expect(ringAreaM2(square)).toBeGreaterThan(11_000);
  expect(ringAreaM2(square)).toBeLessThan(13_000);
});

it("recovers centre and radius from a circle ring", () => {
  const fitted = fitCircle(circleRing([-87.2, 14.08], 750));
  expect(fitted.center[0]).toBeCloseTo(-87.2, 5);
  expect(fitted.center[1]).toBeCloseTo(14.08, 5);
  expect(fitted.radiusM).toBeGreaterThanOrEqual(749);
  expect(fitted.radiusM).toBeLessThanOrEqual(751);
});

it("describes the size", () => {
  expect(formatSize({ shape: "CIRCLE", center: [0, 0], radiusM: 200 })).toBe("Radio de 200 m");
  expect(formatSize({ shape: "POLYGON", ring: square })).toMatch(/^Área de 1[.,]2 ha$/);
});
