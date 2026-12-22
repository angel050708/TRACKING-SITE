import type { Prisma } from "@/generated/prisma/client";
import { getDb } from "@/platform/db";
import type { GeofenceArea, GeofenceView, LngLat } from "./domain";

type GeofenceRow = Prisma.GeofenceGetPayload<{ include: { vehicles: true } }>;

function toArea(row: GeofenceRow): GeofenceArea {
  const points = row.points as LngLat[]; // validated when saved
  return row.shape === "CIRCLE"
    ? { shape: "CIRCLE", center: points[0]!, radiusM: row.radiusM! }
    : { shape: "POLYGON", ring: points };
}

export async function listGeofences(
  filter: { onlyActive?: boolean } = {},
): Promise<GeofenceView[]> {
  const rows = await getDb().geofence.findMany({
    where: filter.onlyActive ? { active: true } : undefined,
    include: { vehicles: true },
    orderBy: { name: "asc" },
  });
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    area: toArea(row),
    onEnter: row.onEnter,
    onExit: row.onExit,
    active: row.active,
    vehicleIds: row.vehicles.map((link) => link.vehicleId),
  }));
}
