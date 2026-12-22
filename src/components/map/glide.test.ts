import { describe, expect, it } from "vitest";
import { glideDuration, glidePosition } from "./glide";

describe("glide", () => {
  const glide = {
    from: [0, 0] as [number, number],
    to: [2, 4] as [number, number],
    startedAt: 1000,
    duration: 100,
  };

  it("interpolates and then stays at the destination", () => {
    expect(glidePosition(glide, 1050)).toEqual([1, 2]);
    expect(glidePosition(glide, 5000)).toEqual([2, 4]);
  });

  it("lasts as long as the time between reports, up to a cap", () => {
    expect(glideDuration([-87.2, 14], [-87.2, 14.001], 4000)).toBe(4000);
    expect(glideDuration([-87.2, 14], [-87.2, 14.001], 600_000)).toBe(15_000);
  });

  it("jumps over implausible distances", () => {
    expect(glideDuration([-87.2, 14], [-87.2, 14.1], 4000)).toBe(0);
  });
});
