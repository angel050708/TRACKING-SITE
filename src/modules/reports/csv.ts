import type { ReportRange, ReportRow } from "./domain";

/** A leading apostrophe stops spreadsheets from running a name such as "=HYPERLINK(...)" as a formula. */
export function csvCell(value: string | number): string {
  const raw = String(value);
  const formula = typeof value === "string" && /^\s*[=+\-@\t\r]/.test(raw);
  // Some regions open the file splitting by ";", so separators inside a name would start a new cell.
  const text = (formula ? "'" : "") + raw.replace(/[;\t\r\n]+/g, " ");
  return /[",;\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

const hoursAndMinutes = (ms: number) => {
  const minutes = Math.round(ms / 60_000);
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;
};

/** UTF-8 with a byte order mark, without which Excel garbles accents. */
export function reportCsv(rows: ReportRow[], { from, to }: ReportRange): string {
  const header = [
    "Placa",
    "Vehículo",
    "Desde",
    "Hasta",
    "Viajes",
    "Distancia (km)",
    "Tiempo en marcha (h:mm)",
    "Velocidad máxima (km/h)",
    "Alertas",
  ];
  const lines = rows.map((row) => [
    row.plate,
    row.name,
    from,
    to,
    row.trips,
    (row.distanceM / 1000).toFixed(1),
    hoursAndMinutes(row.drivingMs),
    Math.round(row.maxSpeedKmh),
    row.alerts,
  ]);
  const body = [header, ...lines].map((line) => line.map(csvCell).join(",")).join("\r\n");
  return `\uFEFF${body}\r\n`;
}
