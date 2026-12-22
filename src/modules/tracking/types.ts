import type { AlertView } from "@/modules/alerts/domain";
import type { VehicleKind } from "@/modules/fleet/domain";

// Shapes shared by server queries, the live stream and the screens. Times are epoch milliseconds.

export type Motion = "MOVING" | "STOPPED";

export type LiveState = {
  lng: number;
  lat: number;
  speedKmh: number;
  heading: number | null;
  battery: number | null;
  recordedAt: number;
  receivedAt: number;
  motion: Motion;
  motionSince: number;
};

export type LiveVehicle = {
  id: string;
  name: string;
  plate: string;
  kind: VehicleKind;
  speedLimitKmh: number;
  driverName: string | null;
  /** Null until its device sends the first position. */
  state: LiveState | null;
};

/** `OFFLINE`: had a signal and lost it. `NEVER`: no position received yet. */
export type VehicleStatus = "MOVING" | "STOPPED" | "OFFLINE" | "NEVER";

export const OFFLINE_AFTER_MS = 5 * 60_000;

export const VEHICLE_STATUS_LABELS: Record<VehicleStatus, string> = {
  MOVING: "En marcha",
  STOPPED: "Detenido",
  OFFLINE: "Sin señal",
  NEVER: "Sin datos aún",
};

export function vehicleStatus(state: LiveState | null, now: number): VehicleStatus {
  if (!state) return "NEVER";
  if (now - state.receivedAt > OFFLINE_AFTER_MS) return "OFFLINE";
  return state.motion;
}

/** Messages of `GET /api/live`, one JSON object per SSE `data:` line. */
export type LiveEvent =
  | { type: "snapshot"; vehicles: LiveVehicle[]; pendingAlerts: number }
  | { type: "state"; vehicleId: string; state: LiveState }
  | { type: "alert"; alert: AlertView };

export type TripView = {
  id: string;
  startedAt: number;
  /** Null while in progress. */
  endedAt: number | null;
  distanceM: number;
  maxSpeedKmh: number;
  driverName: string | null;
};

export type TrackPoint = {
  t: number;
  lng: number;
  lat: number;
  speedKmh: number;
  heading: number | null;
};

/** What the road strip draws: one local day of one vehicle. */
export type DayStripData = {
  /** Midnight in Honduras. */
  dayStart: number;
  /** Driving intervals, clipped to the day. */
  drives: { from: number; to: number }[];
  alerts: { id: string; at: number; type: AlertView["type"] }[];
};

export type DayHistory = {
  vehicle: { id: string; name: string; plate: string; speedLimitKmh: number };
  /** YYYY-MM-DD */
  day: string;
  strip: DayStripData;
  trips: TripView[];
  alerts: AlertView[];
  /** Ordered by time, thinned to at most 5000. */
  points: TrackPoint[];
};
