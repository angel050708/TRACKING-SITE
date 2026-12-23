import { expect, it } from "vitest";
import { windowLimit } from "./window-limit";

it("allows up to the maximum per key and starts over in the next window", () => {
  const allow = windowLimit(2, 1000);
  expect([allow("a", 0), allow("a", 10), allow("a", 20)]).toEqual([true, true, false]);
  expect(allow("b", 20)).toBe(true);
  expect(allow("a", 1000)).toBe(true);
});
