import type { AlertType } from "@/modules/alerts/domain";
import type { GeofenceView } from "@/modules/geofences/domain";
import { bearing, distanceM, isInside } from "@/lib/geo";
import type { Motion } from "../types";

// The tracking rules of docs/diseno.md. Pure: all time comes in with the data.

export const MOVING_KMH = 5;
export const TRIP_STOP_MS = 3 * 60_000;
export const GAP_MS = 10 * 60_000;
export const SPEEDING_MARGIN_KMH = 5;
export const LOW_BATTERY_BELOW = 15;
export const BATTERY_REARM_ABOVE = 25;
const MAX_PLAUSIBLE_KMH = 250;
const MIN_DERIVE_MS = 1_000;
const NOISE_M = 5;

export type EngineVehicle = { id: string; speedLimitKmh: number; driverId: string | null };

export type EnginePosition = {
  lat: number;
  lng: number;
  recordedAt: number;
  speedKmh?: number | null;
  heading?: number | null;
  accuracyM?: number | null;
  battery?: number | null;
};

export type EngineTrip = {
  id: string;
  driverId: string | null;
  startedAt: number;
  endedAt: number | null;
  startLat: number;
  startLng: number;
  /** Last point that counted as travel: where the vehicle is, or where it stopped. */
  endLat: number;
  endLng: number;
  distanceM: number;
  maxSpeedKmh: number;
};

export type EngineState = {
  lat: number;
  lng: number;
  speedKmh: number;
  heading: number | null;
  battery: number | null;
  recordedAt: number;
  motion: Motion;
  motionSince: number;
  lowBattery: boolean;
  trip: EngineTrip | null;
  /** The speeding episode in progress. */
  speeding: { id: string; maxKmh: number } | null;
};

export type Presence = { geofenceId: string; inside: boolean; since: number };

export type OpenedAlert = {
  id: string;
  type: AlertType;
  geofenceId: string | null;
  lat: number;
  lng: number;
  value: number | null;
  occurredAt: number;
  endedAt: number | null;
};

export type AlertChange = { id: string; value: number; endedAt: number | null };

type Context = {
  vehicle: EngineVehicle;
  geofences: GeofenceView[];
  newId: () => string;
};

export type EngineRun = Context & {
  state: EngineState | null;
  presences: Presence[];
  /** Ordered by time. Anything not newer than the state is skipped. */
  positions: EnginePosition[];
};

export type EngineResult = {
  state: EngineState | null;
  /** The positions that advanced the state, with speed and heading filled in. */
  track: (EnginePosition & { speedKmh: number; heading: number | null })[];
  /** Every trip created or modified, in its final shape. */
  trips: EngineTrip[];
  presences: Presence[];
  openedAlerts: OpenedAlert[];
  /** Changes to speeding alerts that were already open before this run. */
  alertChanges: AlertChange[];
};

/** Everything the run touched, keyed so a later change replaces the earlier one. */
type Effects = {
  trips: Map<string, EngineTrip>;
  presences: Map<string, Presence>;
  opened: Map<string, OpenedAlert>;
  changed: Map<string, AlertChange>;
};

export function advance(run: EngineRun): EngineResult {
  const effects: Effects = {
    trips: new Map(),
    presences: new Map(),
    opened: new Map(),
    changed: new Map(),
  };
  const presences = new Map(run.presences.map((p) => [p.geofenceId, p]));
  const track: EngineResult["track"] = [];
  let state = run.state;

  for (const position of run.positions) {
    if (state && position.recordedAt <= state.recordedAt) continue;
    state = step(run, state, position, presences, effects);
    track.push({ ...position, speedKmh: state.speedKmh, heading: state.heading });
  }

  return {
    state,
    track,
    trips: [...effects.trips.values()],
    presences: [...effects.presences.values()],
    openedAlerts: [...effects.opened.values()],
    alertChanges: [...effects.changed.values()],
  };
}

function step(
  context: Context,
  previous: EngineState | null,
  position: EnginePosition,
  presences: Map<string, Presence>,
  effects: Effects,
): EngineState {
  const hadGap = previous !== null && position.recordedAt - previous.recordedAt > GAP_MS;
  const speedKmh = position.speedKmh ?? deriveSpeed(previous, position);
  const motion: Motion = speedKmh >= MOVING_KMH ? "MOVING" : "STOPPED";
  const keepsMotion = previous !== null && !hadGap && previous.motion === motion;
  const state: EngineState = {
    lat: position.lat,
    lng: position.lng,
    speedKmh,
    heading: position.heading ?? deriveHeading(previous, position),
    battery: position.battery ?? previous?.battery ?? null,
    recordedAt: position.recordedAt,
    motion,
    motionSince: keepsMotion ? previous.motionSince : position.recordedAt,
    lowBattery: previous?.lowBattery ?? false,
    trip: previous?.trip ?? null,
    speeding: previous?.speeding ?? null,
  };

  if (previous && hadGap) closeAfterSilence(previous, state, effects);
  updateTrip(context, previous, state, effects);
  updateSpeeding(context, state, effects);
  updateBattery(context, state, position, effects);
  updateGeofences(context, state, presences, effects);
  return state;
}

/** A trip ends when the vehicle stopped, not when the stop was long enough to be noticed. */
export function tripEndTime(state: { motion: Motion; motionSince: number; recordedAt: number }) {
  return state.motion === "STOPPED" ? state.motionSince : state.recordedAt;
}

function closeTrip(state: EngineState, endedAt: number, effects: Effects) {
  if (!state.trip) return;
  effects.trips.set(state.trip.id, { ...state.trip, endedAt });
  state.trip = null;
}

function closeAfterSilence(previous: EngineState, state: EngineState, effects: Effects) {
  closeTrip(state, tripEndTime(previous), effects);
  if (state.speeding) endSpeeding(state, previous.recordedAt, effects);
}

function updateTrip(
  { vehicle, newId }: Context,
  previous: EngineState | null,
  state: EngineState,
  effects: Effects,
) {
  const stoppedLongEnough =
    previous?.motion === "STOPPED" && state.recordedAt - previous.motionSince >= TRIP_STOP_MS;
  if (stoppedLongEnough) closeTrip(state, previous.motionSince, effects);

  if (!state.trip) {
    if (state.motion !== "MOVING") return;
    state.trip = {
      id: newId(),
      driverId: vehicle.driverId,
      startedAt: state.recordedAt,
      endedAt: null,
      startLat: state.lat,
      startLng: state.lng,
      endLat: state.lat,
      endLng: state.lng,
      distanceM: 0,
      maxSpeedKmh: state.speedKmh,
    };
    effects.trips.set(state.trip.id, state.trip);
    return;
  }

  // While stopped, GPS jitter must add no distance; only the arrival at the stop counts.
  if (state.motion === "STOPPED" && previous?.motion === "STOPPED") return;
  const { trip } = state;
  state.trip = {
    ...trip,
    endLat: state.lat,
    endLng: state.lng,
    distanceM: trip.distanceM + distanceM([trip.endLng, trip.endLat], [state.lng, state.lat]),
    maxSpeedKmh: Math.max(trip.maxSpeedKmh, state.speedKmh),
  };
  effects.trips.set(trip.id, state.trip);
}

function recordSpeeding(state: EngineState, endedAt: number | null, effects: Effects) {
  const { id, maxKmh } = state.speeding!;
  const opened = effects.opened.get(id);
  if (opened) effects.opened.set(id, { ...opened, value: maxKmh, endedAt });
  else effects.changed.set(id, { id, value: maxKmh, endedAt });
}

function endSpeeding(state: EngineState, endedAt: number, effects: Effects) {
  recordSpeeding(state, endedAt, effects);
  state.speeding = null;
}

function openAlert(
  { newId }: Context,
  state: EngineState,
  type: AlertType,
  extra: { geofenceId?: string; value?: number },
  effects: Effects,
): string {
  const id = newId();
  effects.opened.set(id, {
    id,
    type,
    geofenceId: extra.geofenceId ?? null,
    value: extra.value ?? null,
    lat: state.lat,
    lng: state.lng,
    occurredAt: state.recordedAt,
    endedAt: null,
  });
  return id;
}

function updateSpeeding(context: Context, state: EngineState, effects: Effects) {
  const limit = context.vehicle.speedLimitKmh;
  const { speeding, speedKmh } = state;
  if (!speeding) {
    if (speedKmh <= limit + SPEEDING_MARGIN_KMH) return;
    const id = openAlert(context, state, "SPEEDING", { value: speedKmh }, effects);
    state.speeding = { id, maxKmh: speedKmh };
  } else if (speedKmh <= limit) {
    endSpeeding(state, state.recordedAt, effects);
  } else if (speedKmh > speeding.maxKmh) {
    state.speeding = { ...speeding, maxKmh: speedKmh };
    recordSpeeding(state, null, effects);
  }
}

function updateBattery(
  context: Context,
  state: EngineState,
  { battery }: EnginePosition,
  effects: Effects,
) {
  if (battery == null) return;
  if (!state.lowBattery && battery < LOW_BATTERY_BELOW) {
    openAlert(context, state, "LOW_BATTERY", { value: battery }, effects);
    state.lowBattery = true;
  } else if (state.lowBattery && battery > BATTERY_REARM_ABOVE) {
    state.lowBattery = false;
  }
}

function updateGeofences(
  context: Context,
  state: EngineState,
  presences: Map<string, Presence>,
  effects: Effects,
) {
  // GPS jitter around a vehicle parked on the edge is not a crossing.
  const parked = state.motion === "STOPPED" && state.motionSince < state.recordedAt;
  for (const fence of context.geofences) {
    const applies = fence.vehicleIds.length === 0 || fence.vehicleIds.includes(context.vehicle.id);
    if (!fence.active || !applies) continue;

    const inside = isInside([state.lng, state.lat], fence.area);
    const known = presences.get(fence.id);
    if (known && (parked || known.inside === inside)) continue;

    const presence = { geofenceId: fence.id, inside, since: state.recordedAt };
    presences.set(fence.id, presence);
    effects.presences.set(fence.id, presence);
    if (known && (inside ? fence.onEnter : fence.onExit)) {
      const type = inside ? "GEOFENCE_ENTER" : "GEOFENCE_EXIT";
      openAlert(context, state, type, { geofenceId: fence.id }, effects);
    }
  }
}

/** For devices that send no speed: distance over time since the previous position. */
function deriveSpeed(previous: EngineState | null, position: EnginePosition): number {
  if (!previous) return 0;
  const elapsed = position.recordedAt - previous.recordedAt;
  if (elapsed > GAP_MS) return 0;
  if (elapsed < MIN_DERIVE_MS) return previous.speedKmh;
  const metres = distanceM([previous.lng, previous.lat], [position.lng, position.lat]);
  if (metres <= Math.max(NOISE_M, position.accuracyM ?? 0)) return 0;
  const kmh = (metres / elapsed) * 3_600;
  // A jump this fast is a GPS error, not movement.
  return kmh > MAX_PLAUSIBLE_KMH ? previous.speedKmh : kmh;
}

function deriveHeading(previous: EngineState | null, position: EnginePosition): number | null {
  if (!previous) return null;
  const from: [number, number] = [previous.lng, previous.lat];
  const to: [number, number] = [position.lng, position.lat];
  return distanceM(from, to) > NOISE_M ? Math.round(bearing(from, to)) % 360 : previous.heading;
}
