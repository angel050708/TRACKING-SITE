import type { Prisma } from "@/generated/prisma/client";
import { getDb } from "@/platform/db";
import type { AlertListItem, AlertView } from "./domain";
import {
  alertWhere,
  formatCursor,
  pendingUntil,
  type AlertCursor,
  type AlertFilter,
} from "./filters";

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

export const ALERT_PAGE_SIZE = 50;

const listInclude = {
  ...alertInclude,
  vehicle: { select: { ...alertInclude.vehicle.select, speedLimitKmh: true } },
} satisfies Prisma.AlertInclude;

/** One page, newest first; `cursor` continues after the last row of the previous page. */
export async function listAlerts(filter: AlertFilter, cursor?: AlertCursor) {
  const loadedAt = Date.now();
  const after = cursor && {
    OR: [
      { occurredAt: { lt: new Date(cursor.at) } },
      { occurredAt: new Date(cursor.at), id: { lt: cursor.id } },
    ],
  };
  const rows = await getDb().alert.findMany({
    where: { AND: [alertWhere(filter), after ?? {}] },
    include: listInclude,
    orderBy: [{ occurredAt: "desc" }, { id: "desc" }],
    take: ALERT_PAGE_SIZE + 1,
  });
  const alerts: AlertListItem[] = rows
    .slice(0, ALERT_PAGE_SIZE)
    .map((row) => ({ ...toAlertView(row), speedLimitKmh: row.vehicle.speedLimitKmh }));
  const last = rows.length > ALERT_PAGE_SIZE ? alerts.at(-1) : undefined;
  return {
    alerts,
    nextCursor: last && formatCursor({ at: last.occurredAt, id: last.id }),
    loadedAt,
  };
}

/** How many "Atender todas" would acknowledge. */
export const countAcknowledgeable = (filter: AlertFilter, until: number): Promise<number> =>
  getDb().alert.count({ where: pendingUntil(filter, until) });
