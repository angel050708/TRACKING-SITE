// Honduras is UTC-6 all year, so days can be computed with a fixed offset.
export const TIME_ZONE = "America/Tegucigalpa";
const OFFSET = "-06:00";
export const DAY_MS = 86_400_000;

const format = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("es-HN", { timeZone: TIME_ZONE, ...options });

const isoDay = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE });
const time = format({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const shortDate = format({ day: "numeric", month: "short" });
const longDate = format({ weekday: "long", day: "numeric", month: "long" });

/** Local calendar day as YYYY-MM-DD. */
export const toDay = (at: number | Date): string => isoDay.format(at);
export const today = (): string => toDay(Date.now());

/** Epoch milliseconds of local midnight of a YYYY-MM-DD day. */
export const dayStart = (day: string): number => Date.parse(`${day}T00:00:00${OFFSET}`);
export const addDays = (day: string, days: number): string => toDay(dayStart(day) + days * DAY_MS);

export const formatTime = (at: number): string => time.format(at);
export const formatDateTime = (at: number): string => `${shortDate.format(at)}, ${time.format(at)}`;
export const formatDay = (day: string): string => longDate.format(dayStart(day));

/** "3 h 05 min", "12 min", "40 s". */
export function formatDuration(ms: number): string {
  const seconds = Math.max(0, Math.round(ms / 1000));
  if (seconds < 60) return `${seconds} s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, "0")} min`;
}
