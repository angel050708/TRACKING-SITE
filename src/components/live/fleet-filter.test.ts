import { describe, expect, it } from "vitest";
import { matchesSearch, searchText } from "./fleet-filter";

const haystack = searchText({
  id: "1",
  name: "Camión de reparto",
  plate: "HAB 1234",
  kind: "TRUCK",
  speedLimitKmh: 80,
  driverName: "José Núñez",
  state: null,
});

describe("fleet search", () => {
  it.each(["camion", "CAMIÓN", "jose nunez", "hab1234", "1234 reparto", "  "])("finds %j", (q) => {
    expect(matchesSearch(haystack, q)).toBe(true);
  });

  it("requires every word", () => {
    expect(matchesSearch(haystack, "camion maria")).toBe(false);
  });
});
