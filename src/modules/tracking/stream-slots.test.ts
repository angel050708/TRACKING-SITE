import { expect, it } from "vitest";
import { takeStreamSlot } from "./stream-slots";

it("bounds streams per address and frees each place once", () => {
  const taken = Array.from({ length: 10 }, () => takeStreamSlot("a"));
  expect(taken.every(Boolean)).toBe(true);
  expect(takeStreamSlot("a")).toBeNull();
  expect(takeStreamSlot("b")).not.toBeNull();

  taken[0]!();
  taken[0]!();
  expect(takeStreamSlot("a")).not.toBeNull();
  expect(takeStreamSlot("a")).toBeNull();
});

it("bounds the total", () => {
  let open = 0;
  while (takeStreamSlot(`address-${open}`)) open++;
  expect(open).toBeLessThanOrEqual(200);
  expect(open).toBeGreaterThan(150);
});
