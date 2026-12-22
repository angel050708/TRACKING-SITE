import { addDays, dayStart, toDay } from "@/lib/time";

export const MAX_RANGE_DAYS = 92;

export const RANGE_LABELS = {
  hoy: "Hoy",
  ayer: "Ayer",
  semana: "Últimos 7 días",
  mes: "Este mes",
  personalizado: "Personalizado",
};

export type RangePreset = keyof typeof RANGE_LABELS;

export type ReportRange = {
  preset: RangePreset;
  /** Local days, YYYY-MM-DD, both included. */
  from: string;
  to: string;
  /** Why the requested range could not be used. */
  problem?: string;
};

type Params = Record<string, string | string[] | undefined>;

/** `toDay(dayStart(x))` differs from x for days that do not exist, such as 31 February. */
function isDay(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const start = dayStart(value);
  return !Number.isNaN(start) && toDay(start) === value;
}

function customRange(params: Params, today: string): ReportRange {
  const { desde, hasta } = params;
  const fallback = { preset: "personalizado" as const, from: today, to: today };
  if (!isDay(desde) || !isDay(hasta)) {
    return { ...fallback, problem: "Elige las dos fechas del rango. Se muestra hoy." };
  }
  if (desde > hasta) {
    return { ...fallback, problem: "La fecha inicial es posterior a la final. Se muestra hoy." };
  }
  if (daysBetween(desde, hasta).length > MAX_RANGE_DAYS) {
    return { ...fallback, problem: "El rango admite hasta 92 días. Se muestra hoy." };
  }
  return { preset: "personalizado", from: desde, to: hasta };
}

export function parseRange(params: Params, today: string): ReportRange {
  switch (params.rango) {
    case "personalizado":
      return customRange(params, today);
    case "ayer": {
      const yesterday = addDays(today, -1);
      return { preset: "ayer", from: yesterday, to: yesterday };
    }
    case "semana":
      return { preset: "semana", from: addDays(today, -6), to: today };
    case "mes":
      return { preset: "mes", from: `${today.slice(0, 7)}-01`, to: today };
    default:
      return { preset: "hoy", from: today, to: today };
  }
}

export function rangeSearchParams({ preset, from, to }: ReportRange): string {
  const custom = preset === "personalizado" ? `&desde=${from}&hasta=${to}` : "";
  return `rango=${preset}${custom}`;
}

export function daysBetween(from: string, to: string): string[] {
  const days: string[] = [];
  // The extra bound keeps an absurd range, such as year 1 to year 9999, from looping for long.
  for (let day = from; day <= to && days.length <= MAX_RANGE_DAYS; day = addDays(day, 1)) {
    days.push(day);
  }
  return days;
}

export type ReportTotals = {
  trips: number;
  distanceM: number;
  drivingMs: number;
  maxSpeedKmh: number;
  alerts: number;
};

export type ReportRow = ReportTotals & { vehicleId: string; name: string; plate: string };

export function reportTotals(rows: ReportTotals[]): ReportTotals {
  const totals = { trips: 0, distanceM: 0, drivingMs: 0, maxSpeedKmh: 0, alerts: 0 };
  for (const row of rows) {
    totals.trips += row.trips;
    totals.distanceM += row.distanceM;
    totals.drivingMs += row.drivingMs;
    totals.alerts += row.alerts;
    totals.maxSpeedKmh = Math.max(totals.maxSpeedKmh, row.maxSpeedKmh);
  }
  return totals;
}
