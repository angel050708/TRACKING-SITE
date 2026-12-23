import { expect, it } from "vitest";
import { takeStreamSlot } from "./stream-slots";

it("bounds streams per address and frees each place once", () => {
  const taken = Array.from({ length: 10 }, () => takeStreamSlot("a", "demo"));
  expect(taken.every(Boolean)).toBe(true);
  expect(takeStreamSlot("a", "demo")).toBeNull();
  expect(takeStreamSlot("b", "demo")).not.toBeNull();

  taken[0]!();
  taken[0]!();
  expect(takeStreamSlot("a", "demo")).not.toBeNull();
  expect(takeStreamSlot("a", "demo")).toBeNull();
});

it("bounds the total of visitors and still leaves room for the staff", () => {
  let open = 0;
  while (takeStreamSlot(`address-${open}`, "demo")) open++;
  expect(open).toBeLessThanOrEqual(120);
  expect(takeStreamSlot("address-0", "staff")).not.toBeNull();
});
