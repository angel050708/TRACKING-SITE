import { DAY_MS, dayStart } from "@/lib/time";
import { isCalendarDay } from "@/platform/validation";
import { ALERT_TYPE_LABELS, type AlertType } from "./domain";

export type AlertFilter = {
  vehicleId?: string;
  type?: AlertType;
  /** Local days, YYYY-MM-DD, both included. */
  from?: string;
  to?: string;
  onlyPending: boolean;
};

export type AlertCursor = { at: number; id: string };

type Params = Record<string, string | string[] | undefined>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const text = (value: unknown): string => (typeof value === "string" ? value : "");
const isAlertType = (value: string): value is AlertType => Object.hasOwn(ALERT_TYPE_LABELS, value);

/** Reads the URL of /alertas; anything unrecognised is ignored. */
export function parseAlertFilter(params: Params): AlertFilter {
  const vehicleId = text(params.vehiculo);
  const type = text(params.tipo);
  const from = text(params.desde);
  const to = text(params.hasta);
  return {
    vehicleId: UUID.test(vehicleId) ? vehicleId : undefined,
    type: isAlertType(type) ? type : undefined,
    from: isCalendarDay(from) ? from : undefined,
    to: isCalendarDay(to) ? to : undefined,
    onlyPending: params.ver !== "todas",
  };
}

export function alertSearchParams(filter: AlertFilter): URLSearchParams {
  const params = new URLSearchParams();
  if (filter.vehicleId) params.set("vehiculo", filter.vehicleId);
  if (filter.type) params.set("tipo", filter.type);
  if (filter.from) params.set("desde", filter.from);
  if (filter.to) params.set("hasta", filter.to);
  if (!filter.onlyPending) params.set("ver", "todas");
  return params;
}

export const formatCursor = ({ at, id }: AlertCursor): string => `${at}_${id}`;

export function parseCursor(value: unknown): AlertCursor | undefined {
  const [at = "", id = ""] = text(value).split("_");
  return /^\d{1,14}$/.test(at) && UUID.test(id) ? { at: Number(at), id } : undefined;
}

/** The Prisma condition for a filter; the list and "acknowledge all" must agree on it. */
export function alertWhere({ vehicleId, type, from, to, onlyPending }: AlertFilter) {
  return {
    vehicleId,
    type,
    occurredAt: {
      gte: from ? new Date(dayStart(from)) : undefined,
      lt: to ? new Date(dayStart(to) + DAY_MS) : undefined,
    },
    acknowledgedAt: onlyPending ? null : undefined,
  };
}

/** Pending alerts matching the filter that were already recorded at `until`, when the page was loaded. */
export function pendingUntil(filter: AlertFilter, until: number) {
  return {
    AND: [alertWhere(filter), { acknowledgedAt: null, createdAt: { lte: new Date(until) } }],
  };
}
