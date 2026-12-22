import { addDays, DAY_MS, dayStart } from "@/lib/time";
import { getDb } from "@/platform/db";
import type { ReportRange, ReportRow } from "./domain";

const bounds = ({ from, to }: ReportRange) =>
  [new Date(dayStart(from)), new Date(dayStart(to) + DAY_MS)] as const;

/**
 * One row per vehicle. A trip belongs to the day it started; one still open counts up to the last
 * position. Archived vehicles appear only if they did something in the range.
 */
export function getReportRows(range: ReportRange): Promise<ReportRow[]> {
  const [start, end] = bounds(range);
  return getDb().$queryRaw<ReportRow[]>`
    WITH trips AS (
      SELECT t.vehicle_id,
             count(*)::int AS trips,
             sum(t.distance_m) AS distance_m,
             sum(greatest(
               extract(epoch FROM coalesce(t.ended_at, s.recorded_at, t.started_at) - t.started_at),
               0
             ))::float8 * 1000 AS driving_ms,
             max(t.max_speed_kmh) AS max_speed_kmh
      FROM trip t
      LEFT JOIN vehicle_state s ON s.vehicle_id = t.vehicle_id
      WHERE t.started_at >= ${start} AND t.started_at < ${end}
      GROUP BY t.vehicle_id
    ),
    alerts AS (
      SELECT vehicle_id, count(*)::int AS alerts
      FROM alert
      WHERE occurred_at >= ${start} AND occurred_at < ${end}
      GROUP BY vehicle_id
    )
    SELECT v.id AS "vehicleId",
           v.name,
           v.plate,
           coalesce(trips.trips, 0) AS trips,
           coalesce(trips.distance_m, 0)::float8 AS "distanceM",
           coalesce(trips.driving_ms, 0)::float8 AS "drivingMs",
           coalesce(trips.max_speed_kmh, 0)::float8 AS "maxSpeedKmh",
           coalesce(alerts.alerts, 0) AS alerts
    FROM vehicle v
    LEFT JOIN trips ON trips.vehicle_id = v.id
    LEFT JOIN alerts ON alerts.vehicle_id = v.id
    WHERE v.archived_at IS NULL OR trips.vehicle_id IS NOT NULL OR alerts.vehicle_id IS NOT NULL
    ORDER BY v.name, v.plate`;
}

/** Metres driven per vehicle and local day; days without trips are absent. */
export async function getDailyDistance(
  range: ReportRange,
): Promise<Record<string, Record<string, number>>> {
  const [start, end] = bounds(range);
  // Days are counted from the start of the range (Honduras has no daylight saving), so the result
  // does not depend on the time zone of the database session.
  const rows = await getDb().$queryRaw<{ vehicleId: string; day: number; distanceM: number }[]>`
    SELECT vehicle_id AS "vehicleId",
           floor(extract(epoch FROM started_at - ${start}) / 86400)::int AS day,
           sum(distance_m)::float8 AS "distanceM"
    FROM trip
    WHERE started_at >= ${start} AND started_at < ${end}
    GROUP BY 1, 2`;
  const byVehicle: Record<string, Record<string, number>> = {};
  for (const { vehicleId, day, distanceM } of rows) {
    (byVehicle[vehicleId] ??= {})[addDays(range.from, day)] = distanceM;
  }
  return byVehicle;
}
