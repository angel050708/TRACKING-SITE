import { describe, expect, it } from "vitest";
import { csvCell, reportCsv } from "./csv";
import { parseRange, rangeSearchParams, reportTotals, type ReportRow } from "./domain";

const today = "2026-12-21";

describe("parseRange", () => {
  it.each([
    [{}, "2026-12-21", "2026-12-21"],
    [{ rango: "ayer" }, "2026-12-20", "2026-12-20"],
    [{ rango: "semana" }, "2026-12-15", "2026-12-21"],
    [{ rango: "mes" }, "2026-12-01", "2026-12-21"],
    [
      { rango: "personalizado", desde: "2026-09-01", hasta: "2026-12-01" },
      "2026-09-01",
      "2026-12-01",
    ],
  ])("reads %o", (params, from, to) => {
    expect(parseRange(params, today)).toMatchObject({ from, to });
    expect(parseRange(params, today).problem).toBeUndefined();
  });

  it.each([
    [{ desde: "2026-08-31", hasta: "2026-12-01" }, "92"],
    [{ desde: "2026-12-05", hasta: "2026-12-01" }, "posterior"],
    [{ desde: "2026-02-31", hasta: "2026-12-01" }, "fechas"],
    [{ desde: "2026-13-01", hasta: "2026-12-01" }, "fechas"],
    [{}, "fechas"],
  ])("falls back to today for %o", (dates, reason) => {
    const range = parseRange({ rango: "personalizado", ...dates }, today);
    expect(range).toMatchObject({ from: today, to: today });
    expect(range.problem).toMatch(reason);
  });

  it("keeps the dates of a custom range in links", () => {
    const range = parseRange(
      { rango: "personalizado", desde: "2026-12-01", hasta: "2026-12-03" },
      today,
    );
    expect(rangeSearchParams(range)).toBe("rango=personalizado&desde=2026-12-01&hasta=2026-12-03");
  });
});

const row: ReportRow = {
  vehicleId: "a",
  name: '=HYPERLINK("x")',
  plate: "HAB 1234",
  trips: 2,
  distanceM: 12_340,
  drivingMs: 3_900_000,
  maxSpeedKmh: 91.6,
  alerts: 1,
};

it("adds up totals and keeps the highest speed", () => {
  const other = { ...row, trips: 1, maxSpeedKmh: 50 };
  expect(reportTotals([row, other])).toMatchObject({ trips: 3, alerts: 2, maxSpeedKmh: 91.6 });
});

describe("CSV", () => {
  it.each(["=1+1", "+504", "-2", "@SUM(A1)", "\tx", "\rx"])("defuses %j", (value) => {
    expect(csvCell(value).replace(/^"/, "")).toMatch(/^'/);
  });

  it("quotes separators and quotes, and leaves numbers alone", () => {
    expect(csvCell('Camión "grande", rojo')).toBe('"Camión ""grande"", rojo"');
    expect(csvCell(-5)).toBe("-5");
  });

  it("starts with a byte order mark and has one line per vehicle", () => {
    const csv = reportCsv([row], { preset: "hoy", from: today, to: today });
    expect(csv.startsWith("\uFEFFPlaca,Vehículo,")).toBe(true);
    expect(csv.trim().split("\r\n")).toHaveLength(2);
    expect(csv).toContain(`"'=HYPERLINK(""x"")",2026-12-21,2026-12-21,2,12.3,1:05,92,1`);
  });
});
