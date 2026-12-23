import { z } from "zod";
import { alertInclude, toAlertView } from "@/modules/alerts/queries";
import { getDb } from "@/platform/db";
import { isCalendarDay } from "@/platform/validation";
import { DAY_MS, dayStart } from "@/lib/time";
import type { DayHistory, DayStripData, LiveState, LiveVehicle, TrackPoint } from "./types";

const MAX_POINTS = 5000;
const MAX_DAY_ALERTS = 2000;

type StateRow = {
  lat: number;
  lng: number;
  speedKmh: number;
  heading: number | null;
  battery: number | null;
  recordedAt: Date;
  receivedAt: Date;
  motion: LiveState["motion"];
  motionSince: Date;
};

export function toLiveState(row: StateRow): LiveState {
  return {
    lng: row.lng,
    lat: row.lat,
    speedKmh: row.speedKmh,
    heading: row.heading,
    battery: row.battery,
    recordedAt: row.recordedAt.getTime(),
    receivedAt: row.receivedAt.getTime(),
    motion: row.motion,
    motionSince: row.motionSince.getTime(),
  };
}

/** Every vehicle that is not archived, ordered by name. */
export async function getLiveFleet(): Promise<LiveVehicle[]> {
  const rows = await getDb().vehicle.findMany({
    where: { archivedAt: null },
    include: { driver: { select: { name: true } }, state: true },
    orderBy: [{ name: "asc" }, { id: "asc" }],
  });
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    plate: row.plate,
    kind: row.kind,
    speedLimitKmh: row.speedLimitKmh,
    driverName: row.driver?.name ?? null,
    state: row.state && toLiveState(row.state),
  }));
}

const dayRange = (day: string) => {
  const from = dayStart(day);
  return { from, to: from + DAY_MS };
};

/** Trips overlapping the day; an open trip runs until its last position. */
async function findTrips(vehicleIds: string[], from: number, to: number) {
  const rows = await getDb().trip.findMany({
    where: {
      vehicleId: { in: vehicleIds },
      startedAt: { lt: new Date(to) },
      OR: [{ endedAt: null }, { endedAt: { gt: new Date(from) } }],
    },
    include: {
      driver: { select: { name: true } },
      liveState: { select: { recordedAt: true } },
    },
    orderBy: { startedAt: "asc" },
  });
  return rows
    .map((row) => ({ ...row, until: row.endedAt ?? row.liveState?.recordedAt ?? row.startedAt }))
    .filter((row) => row.until.getTime() >= from);
}

const findAlerts = (vehicleIds: string[], from: number, to: number) =>
  getDb().alert.findMany({
    where: {
      vehicleId: { in: vehicleIds },
      occurredAt: { gte: new Date(from), lt: new Date(to) },
    },
    include: alertInclude,
    orderBy: { occurredAt: "asc" },
    take: MAX_DAY_ALERTS,
  });

function toStrip(
  vehicleId: string,
  from: number,
  to: number,
  trips: Awaited<ReturnType<typeof findTrips>>,
  alerts: Awaited<ReturnType<typeof findAlerts>>,
): DayStripData {
  return {
    dayStart: from,
    drives: trips
      .filter((trip) => trip.vehicleId === vehicleId)
      .map((trip) => ({
        from: Math.max(from, trip.startedAt.getTime()),
        to: Math.min(to, trip.until.getTime()),
      })),
    alerts: alerts
      .filter((alert) => alert.vehicleId === vehicleId)
      .map((alert) => ({ id: alert.id, at: alert.occurredAt.getTime(), type: alert.type })),
  };
}

/** One strip per requested vehicle, keyed by id. `day` is a local YYYY-MM-DD. */
export async function getDayStrips(
  vehicleIds: string[],
  day: string,
): Promise<Record<string, DayStripData>> {
  const ids = vehicleIds.filter((id) => z.uuid().safeParse(id).success);
  if (!isCalendarDay(day) || ids.length === 0) return {};
  const { from, to } = dayRange(day);
  const [trips, alerts] = await Promise.all([findTrips(ids, from, to), findAlerts(ids, from, to)]);
  return Object.fromEntries(ids.map((id) => [id, toStrip(id, from, to, trips, alerts)]));
}

/** The day's positions, thinned in the database to at most MAX_POINTS keeping both ends. */
async function findPoints(vehicleId: string, from: number, to: number): Promise<TrackPoint[]> {
  const rows = await getDb().$queryRaw<
    { at: Date; lng: number; lat: number; speed: number; heading: number | null }[]
  >`
    WITH day AS (
      SELECT recorded_at AS at, lng, lat, speed_kmh AS speed, heading,
             row_number() OVER (ORDER BY recorded_at) AS n, count(*) OVER () AS total
      FROM position
      WHERE vehicle_id = ${vehicleId}::uuid
        AND recorded_at >= ${new Date(from)} AND recorded_at < ${new Date(to)}
    )
    SELECT at, lng, lat, speed, heading FROM day
    WHERE n = total OR (n - 1) % ceil(total / ${MAX_POINTS - 1}::numeric)::bigint = 0
    ORDER BY n`;
  return rows.map((row) => ({
    t: row.at.getTime(),
    lng: row.lng,
    lat: row.lat,
    speedKmh: row.speed,
    heading: row.heading,
  }));
}

/** Null when the vehicle does not exist or the arguments are not a vehicle id and a real day. */
export async function getDayHistory(vehicleId: string, day: string): Promise<DayHistory | null> {
  if (!z.uuid().safeParse(vehicleId).success || !isCalendarDay(day)) return null;
  const vehicle = await getDb().vehicle.findUnique({
    where: { id: vehicleId },
    select: { id: true, name: true, plate: true, speedLimitKmh: true },
  });
  if (!vehicle) return null;

  const { from, to } = dayRange(day);
  const [trips, alerts, points] = await Promise.all([
    findTrips([vehicleId], from, to),
    findAlerts([vehicleId], from, to),
    findPoints(vehicleId, from, to),
  ]);
  return {
    vehicle,
    day,
    strip: toStrip(vehicleId, from, to, trips, alerts),
    trips: trips.map((trip) => ({
      id: trip.id,
      startedAt: trip.startedAt.getTime(),
      endedAt: trip.endedAt?.getTime() ?? null,
      distanceM: trip.distanceM,
      maxSpeedKmh: trip.maxSpeedKmh,
      driverName: trip.driver?.name ?? null,
    })),
    alerts: alerts.map(toAlertView),
    points,
  };
}
