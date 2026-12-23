// The shift: the only time the app records. SQLite says whether there is one, not the location service.
import * as Location from "expo-location";
import { shouldRecord, toPosition, type QueuedPosition } from "../core/queue";
import { interruptedSince } from "../core/status";
import { armWatchdog, cancelWatchdog, createChannel } from "./notifications";
import { read, readSnapshot, savePositions, write } from "./store";

export const LOCATION_TASK = "ubicacion-de-la-jornada";

const START_ATTEMPTS = 4;
const START_RETRY_MS = 500;

const OPTIONS: Location.LocationTaskOptions = {
  accuracy: Location.Accuracy.High,
  timeInterval: 3_000,
  distanceInterval: 0,
  deferredUpdatesInterval: 15_000,
  foregroundService: {
    notificationTitle: "Jornada activa",
    notificationBody: "Tu oficina ve por dónde vas. Puedes bloquear el teléfono.",
    notificationColor: "#1B4F9C",
    killServiceOnDestroy: false,
  },
};

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Safe to repeat: it restarts the updates and brings the service back if Android had closed it.
 * expo-location refuses until it notices that the app is on screen, a moment after a cold start.
 */
export async function startUpdates(): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      await Location.startLocationUpdatesAsync(LOCATION_TASK, OPTIONS);
      break;
    } catch (error) {
      if (attempt === START_ATTEMPTS) throw error;
      await pause(START_RETRY_MS);
    }
  }
  // The shift may have ended while the service was starting.
  if (read("shiftStartedAt") === null) await stopUpdates();
}

async function stopUpdates(): Promise<void> {
  if (await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK)) {
    await Location.stopLocationUpdatesAsync(LOCATION_TASK);
  }
}

export async function startShift(): Promise<void> {
  const known = await Location.getLastKnownPositionAsync().catch(() => null);
  const now = Date.now();
  write({
    shiftStartedAt: now,
    fixesAfter: known ? Math.min(known.timestamp, now) : 0,
    lastFix: null,
    lastRecorded: null,
    lastAttemptAt: null,
  });
  try {
    await startUpdates();
  } catch (error) {
    await stopShift();
    throw error;
  }
  // The shift works without its notice; the main screen already says when notifications are off.
  await createChannel()
    .then(armWatchdog)
    .catch(() => undefined);
}

/** The saved state changes first: from that moment nothing else is recorded, whatever Android does. */
export async function stopShift(): Promise<void> {
  write({ shiftStartedAt: null, lastFix: null, lastRecorded: null });
  await Promise.allSettled([stopUpdates(), cancelWatchdog()]);
}

/** Each time the app comes to the front. Returns since when the shift had been without a location. */
export async function resumeShift(): Promise<number | null> {
  const state = readSnapshot();
  if (state.shiftStartedAt === null) return null;
  // With the location off, asking again would cancel the request that wakes up when it is turned on.
  if (await Location.hasServicesEnabledAsync()) await startUpdates();
  await armWatchdog().catch(() => undefined);
  return interruptedSince(state, Date.now());
}

/** Saves the locations of one delivery. Does nothing without a shift. */
export function recordFixes(locations: Location.LocationObject[], battery?: number): void {
  if (read("shiftStartedAt") === null) return;
  const fixesAfter = read("fixesAfter");
  let previous = read("lastRecorded");
  let latest: QueuedPosition | null = null;
  const recorded: QueuedPosition[] = [];
  for (const { coords, timestamp } of [...locations].sort((a, b) => a.timestamp - b.timestamp)) {
    if (timestamp <= fixesAfter) continue;
    latest = toPosition(coords, timestamp, previous, battery);
    if (!shouldRecord(previous, latest)) continue;
    recorded.push(latest);
    previous = latest;
  }
  if (!latest) return;
  savePositions(recorded, {
    lastRecorded: previous,
    lastFix: { at: Date.now(), speedKmh: latest.speedKmh ?? null },
  });
}
