import { formatSpeed } from "@/lib/format";
import { formatDateTime, formatDuration, formatTime, toDay } from "@/lib/time";
import { vehicleStatus, type LiveState } from "@/modules/tracking/types";

/** Time of day, with the date when it is not today's. */
export const formatMoment = (at: number, now: number): string =>
  toDay(at) === toDay(now) ? formatTime(at) : formatDateTime(at);

/** The one thing worth knowing about a vehicle, given what it is doing. */
export function vehicleSummary(state: LiveState | null, now: number): string {
  const status = vehicleStatus(state, now);
  if (!state || status === "NEVER") return "Sin datos aún";
  if (status === "MOVING") return formatSpeed(state.speedKmh);
  if (status === "STOPPED") return `Detenido hace ${formatDuration(now - state.motionSince)}`;
  return `Sin señal desde ${formatMoment(state.receivedAt, now)}`;
}
