import type { Prisma } from "@/generated/prisma/client";
import { getDb } from "@/platform/db";
import type { AlertView } from "./domain";

export const alertInclude = {
  vehicle: { select: { name: true, plate: true } },
  geofence: { select: { name: true } },
  acknowledgedBy: { select: { name: true } },
} satisfies Prisma.AlertInclude;

type AlertRow = Prisma.AlertGetPayload<{ include: typeof alertInclude }>;

export function toAlertView(row: AlertRow): AlertView {
  return {
    id: row.id,
    type: row.type,
    vehicleId: row.vehicleId,
    vehicleName: row.vehicle.name,
    plate: row.vehicle.plate,
    geofenceName: row.geofence?.name ?? null,
    lng: row.lng,
    lat: row.lat,
    value: row.value,
    occurredAt: row.occurredAt.getTime(),
    endedAt: row.endedAt?.getTime() ?? null,
    acknowledgedAt: row.acknowledgedAt?.getTime() ?? null,
    acknowledgedByName: row.acknowledgedBy?.name ?? null,
  };
}

export const countPendingAlerts = (): Promise<number> =>
  getDb().alert.count({ where: { acknowledgedAt: null } });
