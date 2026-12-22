import { getDb } from "@/platform/db";

/** Empties every table. Only ever runs against a test database. */
export async function resetDb(): Promise<void> {
  const db = getDb();
  const [row] = await db.$queryRaw<{ name: string }[]>`SELECT current_database() AS name`;
  if (!row?.name.startsWith("tracking_test")) throw new Error("resetDb needs a test database");
  await db.$executeRaw`TRUNCATE app_user, session, failed_attempt, driver, vehicle, device, position,
    vehicle_state, trip, geofence, geofence_vehicle, geofence_presence, alert RESTART IDENTITY CASCADE`;
}
