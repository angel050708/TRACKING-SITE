import { alertInclude, toAlertView } from "@/modules/alerts/queries";
import { getDb, type Tx } from "@/platform/db";
import { getEnv } from "@/platform/env";
import { GAP_MS, tripEndTime } from "./domain/engine";
import type { LiveMessage } from "./live-bus";
import { publish } from "./service";
import { OFFLINE_AFTER_MS } from "./types";

const EVERY_MS = 30_000;
const DELETE_BATCH = 5_000;
/** Arbitrary constant that names this job among PostgreSQL advisory locks. */
const LOCK_KEY = 727_001;

/** Offline alerts and abandoned trips; a no-op while another process is doing it. */
export async function checkSilentVehicles(now = Date.now()): Promise<void> {
  const messages = await getDb().$transaction(
    async (tx) => {
      const [lock] = await tx.$queryRaw<{ ok: boolean }[]>`
        SELECT pg_try_advisory_xact_lock(${LOCK_KEY}) AS ok`;
      if (!lock?.ok) return [];
      const states = await lockSilentStates(tx, now);
      const opened: string[] = [];
      for (const state of states) {
        if (state.currentTripId && state.receivedAt.getTime() < now - GAP_MS) {
          await closeAbandonedTrip(tx, state);
        }
        const connected = state.vehicle.device?.tokenHash && !state.vehicle.archivedAt;
        if (!state.openOfflineId && connected) opened.push(await openOffline(tx, state));
      }
      const alerts = await tx.alert.findMany({
        where: { id: { in: opened } },
        include: alertInclude,
      });
      return alerts.map((row): LiveMessage => ({ type: "alert", alert: toAlertView(row) }));
    },
    { timeout: 20_000 },
  );
  await publish(messages);
}

/** Vehicles that need attention, locked against ingest; one being written right now is skipped. */
async function lockSilentStates(tx: Tx, now: number) {
  const offlineSince = new Date(now - OFFLINE_AFTER_MS);
  const pending = {
    receivedAt: { lt: offlineSince },
    OR: [
      // A revoked or archived vehicle is silent on purpose.
      {
        openOfflineId: null,
        vehicle: { archivedAt: null, device: { is: { tokenHash: { not: null } } } },
      },
      { currentTripId: { not: null } },
    ],
  };
  const candidates = await tx.vehicleState.findMany({
    where: pending,
    select: { vehicleId: true },
  });
  const locked = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM vehicle WHERE id = ANY(${candidates.map((c) => c.vehicleId)}::uuid[])
    FOR NO KEY UPDATE SKIP LOCKED`;
  // Read again: a position may have arrived between the first read and the lock.
  return tx.vehicleState.findMany({
    where: { ...pending, vehicleId: { in: locked.map((row) => row.id) } },
    include: { vehicle: { include: { device: true } } },
  });
}

type SilentState = Awaited<ReturnType<typeof lockSilentStates>>[number];

async function closeAbandonedTrip(tx: Tx, state: SilentState) {
  const endedAt = new Date(
    tripEndTime({
      motion: state.motion,
      motionSince: state.motionSince.getTime(),
      recordedAt: state.recordedAt.getTime(),
    }),
  );
  await tx.trip.updateMany({ where: { id: state.currentTripId! }, data: { endedAt } });
  if (state.openSpeedingId) {
    await tx.alert.updateMany({
      where: { id: state.openSpeedingId },
      data: { endedAt: state.recordedAt },
    });
  }
  await tx.vehicleState.update({
    where: { vehicleId: state.vehicleId },
    data: { currentTripId: null, openSpeedingId: null },
  });
}

async function openOffline(tx: Tx, state: SilentState): Promise<string> {
  const { vehicleId, lat, lng, receivedAt } = state;
  const alert = await tx.alert.create({
    data: { type: "OFFLINE", vehicleId, lat, lng, occurredAt: receivedAt },
  });
  await tx.vehicleState.update({ where: { vehicleId }, data: { openOfflineId: alert.id } });
  return alert.id;
}

/** One bounded batch per table; the next run continues where this one stopped. */
export async function deleteExpired(now = Date.now()): Promise<void> {
  const db = getDb();
  const historyBefore = new Date(now - getEnv().RETENTION_DAYS * 86_400_000);
  // Per vehicle so the (vehicle_id, recorded_at) index is used.
  await db.$executeRaw`
    DELETE FROM position WHERE id IN (
      SELECT old.id FROM vehicle v CROSS JOIN LATERAL (
        SELECT id FROM position
        WHERE vehicle_id = v.id AND recorded_at < ${historyBefore} LIMIT ${DELETE_BATCH}
      ) old LIMIT ${DELETE_BATCH})`;
  await db.$executeRaw`
    DELETE FROM trip WHERE id IN (
      SELECT id FROM trip WHERE started_at < ${historyBefore} AND ended_at IS NOT NULL
      LIMIT ${DELETE_BATCH})`;
  await db.$executeRaw`
    DELETE FROM alert WHERE id IN (
      SELECT id FROM alert WHERE occurred_at < ${historyBefore} LIMIT ${DELETE_BATCH})`;
  await db.session.deleteMany({ where: { expiresAt: { lt: new Date(now) } } });
  await db.failedAttempt.deleteMany({ where: { at: { lt: new Date(now - 86_400_000) } } });
}

const holder = globalThis as unknown as { maintenance?: ReturnType<typeof setInterval> };

export function startMaintenance(): void {
  clearInterval(holder.maintenance);
  let running = false;
  holder.maintenance = setInterval(async () => {
    if (running) return;
    running = true;
    try {
      await checkSilentVehicles();
      await deleteExpired();
    } catch (error) {
      console.error("maintenance failed", error);
    } finally {
      running = false;
    }
  }, EVERY_MS);
  holder.maintenance.unref();
}
