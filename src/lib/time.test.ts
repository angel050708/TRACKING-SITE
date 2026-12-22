import { describe, expect, it } from "vitest";
import { addDays, dayStart, formatDuration, formatTime, toDay } from "./time";

describe("time in Honduras", () => {
  it("starts the day at 06:00 UTC", () => {
    expect(new Date(dayStart("2026-12-21")).toISOString()).toBe("2026-12-21T06:00:00.000Z");
  });

  it("keeps late-evening moments in the local day", () => {
    expect(toDay(Date.parse("2026-12-22T05:59:59Z"))).toBe("2026-12-21");
    expect(toDay(Date.parse("2026-12-22T06:00:00Z"))).toBe("2026-12-22");
  });

  it("crosses month and year ends", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("formats midnight as 00:00", () => {
    expect(formatTime(dayStart("2026-12-21"))).toBe("00:00");
  });

  it("formats durations by size", () => {
    expect(formatDuration(40_000)).toBe("40 s");
    expect(formatDuration(12 * 60_000)).toBe("12 min");
    expect(formatDuration(185 * 60_000)).toBe("3 h 05 min");
  });
});
