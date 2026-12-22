import { randomUUID } from "node:crypto";
import { listGeofences } from "@/modules/geofences/queries";
import { alertInclude, toAlertView } from "@/modules/alerts/queries";
import { hashToken } from "@/platform/auth/token";
import { getDb, type Tx } from "@/platform/db";
import { advance, type EngineResult, type EngineState, type EngineVehicle } from "./domain/engine";
import type { IncomingPosition } from "./input";
import { publishLive, type LiveMessage } from "./live-bus";
import { toLiveState } from "./queries";

const MAX_FUTURE_MS = 5 * 60_000;
const MAX_AGE_MS = 7 * 86_400_000;
const MAX_ACCURACY_M = 200;

export type IngestResult = { accepted: number; ignored: number };

/** The vehicle a device token may write to; null for unknown, revoked or archived. */
export async function findDeviceVehicle(token: string): Promise<string | null> {
  const device = await getDb().device.findUnique({
    where: { tokenHash: hashToken(token) },
    select: { vehicle: { select: { id: true, archivedAt: true } } },
  });
  return device && !device.vehicle.archivedAt ? device.vehicle.id : null;
}

/** Sorted by time, without repeats or positions too old, too far ahead or too imprecise. */
function usable(positions: IncomingPosition[], now: number): IncomingPosition[] {
  const byTime = new Map<number, IncomingPosition>();
  for (const position of positions) {
    const { recordedAt, accuracyM } = position;
    if (recordedAt > now + MAX_FUTURE_MS || recordedAt < now - MAX_AGE_MS) continue;
    if ((accuracyM ?? 0) > MAX_ACCURACY_M) continue;
    byTime.set(recordedAt, position);
  }
  return [...byTime.values()].sort((a, b) => a.recordedAt - b.recordedAt);
}

export async function ingestPositions(
  vehicleId: string,
  positions: IncomingPosition[],
  now = Date.now(),
): Promise<IngestResult> {
  const candidates = usable(positions, now);
  if (candidates.length === 0) return { accepted: 0, ignored: positions.length };

  const geofences = await listGeofences({ onlyActive: true });
  const { accepted, messages } = await getDb().$transaction(
    async (tx) => {
      // The state row does not exist before the first position, so the vehicle row is the lock.
      await tx.$queryRaw`SELECT 1 FROM vehicle WHERE id = ${vehicleId}::uuid FOR NO KEY UPDATE`;
      const fresh = await withoutStored(tx, vehicleId, candidates);
      if (fresh.length === 0) return { accepted: 0, messages: [] };

      const loaded = await loadVehicle(tx, vehicleId);
      const result = advance({ ...loaded, geofences, positions: fresh, newId: randomUUID });
      await storePositions(tx, vehicleId, fresh, result);
      await storeEffects(tx, vehicleId, result);
      if (loaded.openOfflineId) await endOffline(tx, loaded.openOfflineId, now);
      await storeState(tx, vehicleId, result.state!, now);
      return { accepted: fresh.length, messages: await liveMessages(tx, vehicleId, result) };
    },
    { timeout: 20_000, maxWait: 10_000 },
  );

  await publish(messages);
  return { accepted, ignored: positions.length - accepted };
}

async function withoutStored(tx: Tx, vehicleId: string, positions: IncomingPosition[]) {
  const stored = await tx.position.findMany({
    where: { vehicleId, recordedAt: { in: positions.map((p) => new Date(p.recordedAt)) } },
    select: { recordedAt: true },
  });
  const times = new Set(stored.map((row) => row.recordedAt.getTime()));
  return positions.filter((p) => !times.has(p.recordedAt));
}

async function loadVehicle(tx: Tx, vehicleId: string) {
  const row = await tx.vehicle.findUniqueOrThrow({
    where: { id: vehicleId },
    include: { state: { include: { currentTrip: true } }, presences: true },
  });
  const vehicle: EngineVehicle = {
    id: row.id,
    speedLimitKmh: row.speedLimitKmh,
    driverId: row.driverId,
  };
  return {
    vehicle,
    state: row.state && (await toEngineState(tx, row.state)),
    presences: row.presences.map((p) => ({
      geofenceId: p.geofenceId,
      inside: p.inside,
      since: p.since.getTime(),
    })),
    openOfflineId: row.state?.openOfflineId ?? null,
  };
}

type StateWithTrip = NonNullable<
  Awaited<ReturnType<Tx["vehicleState"]["findUnique"]>> & {
    currentTrip: Awaited<ReturnType<Tx["trip"]["findUnique"]>>;
  }
>;

async function toEngineState(tx: Tx, row: StateWithTrip): Promise<EngineState> {
  const speeding = row.openSpeedingId
    ? await tx.alert.findUnique({ where: { id: row.openSpeedingId } })
    : null;
  const trip = row.currentTrip;
  return {
    lat: row.lat,
    lng: row.lng,
    speedKmh: row.speedKmh,
    heading: row.heading,
    battery: row.battery,
    recordedAt: row.recordedAt.getTime(),
    motion: row.motion,
    motionSince: row.motionSince.getTime(),
    lowBattery: row.lowBattery,
    trip: trip && {
      id: trip.id,
      driverId: trip.driverId,
      startedAt: trip.startedAt.getTime(),
      endedAt: null,
      startLat: trip.startLat,
      startLng: trip.startLng,
      endLat: trip.endLat,
      endLng: trip.endLng,
      distanceM: trip.distanceM,
      maxSpeedKmh: trip.maxSpeedKmh,
    },
    speeding: speeding && { id: speeding.id, maxKmh: speeding.value ?? 0 },
  };
}

/** Late positions belong to the history but did not go through the engine. */
async function storePositions(
  tx: Tx,
  vehicleId: string,
  fresh: IncomingPosition[],
  { track }: EngineResult,
) {
  const advanced = new Map(track.map((p) => [p.recordedAt, p]));
  await tx.position.createMany({
    data: fresh.map((position) => {
      const { lat, lng, recordedAt, speedKmh, heading } =
        advanced.get(position.recordedAt) ?? position;
      return {
        vehicleId,
        lat,
        lng,
        speedKmh: speedKmh ?? 0,
        heading: heading ?? null,
        recordedAt: new Date(recordedAt),
      };
    }),
    skipDuplicates: true,
  });
}

async function storeEffects(tx: Tx, vehicleId: string, result: EngineResult) {
  for (const { id, startedAt, endedAt, ...trip } of result.trips) {
    const data = { ...trip, startedAt: new Date(startedAt), endedAt: toDate(endedAt) };
    await tx.trip.upsert({ where: { id }, create: { id, vehicleId, ...data }, update: data });
  }
  for (const { geofenceId, inside, since } of result.presences) {
    const data = { inside, since: new Date(since) };
    await tx.geofencePresence.upsert({
      where: { geofenceId_vehicleId: { geofenceId, vehicleId } },
      create: { geofenceId, vehicleId, ...data },
      update: data,
    });
  }
  if (result.openedAlerts.length > 0) {
    await tx.alert.createMany({
      data: result.openedAlerts.map((alert) => ({
        ...alert,
        vehicleId,
        occurredAt: new Date(alert.occurredAt),
        endedAt: toDate(alert.endedAt),
      })),
    });
  }
  for (const { id, value, endedAt } of result.alertChanges) {
    await tx.alert.updateMany({ where: { id }, data: { value, endedAt: toDate(endedAt) } });
  }
}

const toDate = (at: number | null) => (at === null ? null : new Date(at));

async function endOffline(tx: Tx, alertId: string, now: number) {
  await tx.alert.updateMany({ where: { id: alertId }, data: { endedAt: new Date(now) } });
}

async function storeState(tx: Tx, vehicleId: string, state: EngineState, now: number) {
  const { trip, speeding, recordedAt, motionSince, ...rest } = state;
  const data = {
    ...rest,
    recordedAt: new Date(recordedAt),
    motionSince: new Date(motionSince),
    receivedAt: new Date(now),
    currentTripId: trip?.id ?? null,
    openSpeedingId: speeding?.id ?? null,
    openOfflineId: null,
  };
  await tx.vehicleState.upsert({
    where: { vehicleId },
    create: { vehicleId, ...data },
    update: data,
  });
}

/** Only the final state and the new alerts travel to the open screens. */
async function liveMessages(
  tx: Tx,
  vehicleId: string,
  { openedAlerts }: EngineResult,
): Promise<LiveMessage[]> {
  const state = await tx.vehicleState.findUniqueOrThrow({ where: { vehicleId } });
  const alerts = await tx.alert.findMany({
    where: { id: { in: openedAlerts.map((a) => a.id) } },
    include: alertInclude,
    orderBy: { occurredAt: "asc" },
  });
  return [
    { type: "state", vehicleId, state: toLiveState(state) },
    ...alerts.map((row): LiveMessage => ({ type: "alert", alert: toAlertView(row) })),
  ];
}

/** The data is already committed: a failed notification must not make the device resend. */
export async function publish(messages: LiveMessage[]): Promise<void> {
  try {
    for (const message of messages) await publishLive(message);
  } catch (error) {
    console.error("live publish failed", error);
  }
}
