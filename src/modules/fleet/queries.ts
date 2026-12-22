import type { Prisma } from "@/generated/prisma/client";
import { getDb } from "@/platform/db";
import type { DeviceKind } from "@/generated/prisma/enums";
import type { VehicleKind } from "./domain";

/** Vehicles that can be picked in a form or a filter: not archived, by name. */
export function listVehicleOptions(): Promise<{ id: string; name: string; plate: string }[]> {
  return getDb().vehicle.findMany({
    where: { archivedAt: null },
    select: { id: true, name: true, plate: true },
    orderBy: { name: "asc" },
  });
}

export type DeviceSummary = {
  kind: DeviceKind;
  paired: boolean;
  pairedAt: number | null;
  pairingExpiresAt: number | null;
};

export type VehicleRow = {
  id: string;
  name: string;
  plate: string;
  kind: VehicleKind;
  speedLimitKmh: number;
  driverId: string | null;
  driverName: string | null;
  archived: boolean;
  device: DeviceSummary | null;
};

export type DriverRow = {
  id: string;
  name: string;
  phone: string | null;
  active: boolean;
  plates: string[];
};

const vehicleInclude = { driver: true, device: true } satisfies Prisma.VehicleInclude;
type VehicleRecord = Prisma.VehicleGetPayload<{ include: typeof vehicleInclude }>;

// Hashes never leave this module: screens only learn whether there is a token.
function toVehicleRow({ driver, device, archivedAt, ...vehicle }: VehicleRecord): VehicleRow {
  return {
    id: vehicle.id,
    name: vehicle.name,
    plate: vehicle.plate,
    kind: vehicle.kind,
    speedLimitKmh: vehicle.speedLimitKmh,
    driverId: vehicle.driverId,
    driverName: driver?.name ?? null,
    archived: archivedAt !== null,
    device: device && {
      kind: device.kind,
      paired: device.tokenHash !== null,
      pairedAt: device.pairedAt?.getTime() ?? null,
      pairingExpiresAt: device.pairingExpiresAt?.getTime() ?? null,
    },
  };
}

export async function listVehicles(): Promise<VehicleRow[]> {
  const rows = await getDb().vehicle.findMany({
    include: vehicleInclude,
    orderBy: { name: "asc" },
  });
  return rows.map(toVehicleRow);
}

export async function getVehicle(
  id: string,
): Promise<(VehicleRow & { lastSignalAt: number | null }) | null> {
  const row = await getDb().vehicle.findUnique({
    where: { id },
    include: { ...vehicleInclude, state: { select: { receivedAt: true } } },
  });
  return row && { ...toVehicleRow(row), lastSignalAt: row.state?.receivedAt.getTime() ?? null };
}

export async function listDrivers(): Promise<DriverRow[]> {
  const rows = await getDb().driver.findMany({
    include: { vehicles: { where: { archivedAt: null }, select: { plate: true } } },
    orderBy: [{ active: "desc" }, { name: "asc" }],
  });
  return rows.map(({ id, name, phone, active, vehicles }) => ({
    id,
    name,
    phone,
    active,
    plates: vehicles.map((vehicle) => vehicle.plate),
  }));
}
