import { randomInt } from "node:crypto";
import { reserveAttempt } from "@/modules/identity/attempts";
import { publishFleetChanged } from "@/modules/tracking/live-bus";
import { generateToken, hashToken } from "@/platform/auth/token";
import { getDb, isUniqueViolation, type Tx } from "@/platform/db";
import { AppError, ConflictError, NotFoundError, ValidationError } from "@/platform/errors";
import { isPairingCode, makePairingCode, normalisePairingCode, PAIRING_MINUTES } from "./domain";
import type { DriverInput, VehicleInput } from "./schemas";

const MAX_PAIR_FAILURES_PER_IP = 10;
// Without a trusted proxy every phone shares one key, so its limit has to leave room for all of them.
const MAX_PAIR_FAILURES_SHARED = 100;

export class InvalidCodeError extends AppError {
  constructor() {
    super(
      "INVALID_CODE",
      404,
      "El código no es válido o ya venció. Pide uno nuevo en la oficina.",
      "invalid pairing code",
    );
  }
}

function plateTaken(error: unknown): unknown {
  if (!isUniqueViolation(error)) return error;
  return new ValidationError("duplicate plate", [
    { path: "plate", message: "Ya hay un vehículo con esa placa (puede estar archivado)." },
  ]);
}

export async function createVehicle(input: VehicleInput): Promise<string> {
  try {
    const vehicle = await getDb().vehicle.create({ data: input });
    await publishFleetChanged();
    return vehicle.id;
  } catch (error) {
    throw plateTaken(error);
  }
}

export async function updateVehicle(id: string, input: VehicleInput): Promise<void> {
  try {
    const { count } = await getDb().vehicle.updateMany({ where: { id }, data: input });
    if (count === 0) throw new NotFoundError("vehicle");
  } catch (error) {
    throw plateTaken(error);
  }
  await publishFleetChanged();
}

const noDevice = { tokenHash: null, pairingCodeHash: null, pairingExpiresAt: null, pairedAt: null };

export async function archiveVehicle(id: string): Promise<void> {
  await getDb().$transaction(async (tx) => {
    const { count } = await tx.vehicle.updateMany({
      where: { id, archivedAt: null },
      data: { archivedAt: new Date() },
    });
    if (count === 0) return;
    await tx.device.updateMany({ where: { vehicleId: id }, data: noDevice });
  });
  await publishFleetChanged();
}

export async function restoreVehicle(id: string): Promise<void> {
  await getDb().vehicle.updateMany({ where: { id }, data: { archivedAt: null } });
  await publishFleetChanged();
}

export async function createDriver(input: DriverInput): Promise<string> {
  const driver = await getDb().driver.create({ data: input });
  return driver.id;
}

export async function updateDriver(id: string, input: DriverInput): Promise<void> {
  const { count } = await getDb().driver.updateMany({ where: { id }, data: input });
  if (count === 0) throw new NotFoundError("driver");
  await publishFleetChanged();
}

/** Locks the vehicle so it cannot be archived while its device is being replaced. */
async function lockActiveVehicle(tx: Tx, id: string): Promise<void> {
  const rows = await tx.$queryRaw<{ archived: boolean }[]>`
    SELECT archived_at IS NOT NULL AS archived FROM vehicle WHERE id = ${id}::uuid FOR UPDATE`;
  if (!rows[0]) throw new NotFoundError("vehicle");
  if (rows[0].archived) {
    throw new ConflictError("archived vehicle", {
      publicMessage: "El vehículo está archivado. Restáuralo antes de vincular un dispositivo.",
    });
  }
}

type NewDevice = {
  kind: "PHONE" | "HARDWARE";
  tokenHash?: string;
  pairingCodeHash?: string;
  pairingExpiresAt?: Date;
  pairedAt?: Date;
};

/** One device row per vehicle: whatever was there before stops working. */
async function replaceDevice(vehicleId: string, device: NewDevice): Promise<void> {
  const data = { ...noDevice, ...device };
  await getDb().$transaction(async (tx) => {
    await lockActiveVehicle(tx, vehicleId);
    await tx.device.upsert({ where: { vehicleId }, create: { vehicleId, ...data }, update: data });
  });
}

/** Returns the code once; only its hash is stored. */
export async function startPairing(vehicleId: string): Promise<{ code: string; expiresAt: Date }> {
  const code = makePairingCode(randomInt);
  const expiresAt = new Date(Date.now() + PAIRING_MINUTES * 60_000);
  await replaceDevice(vehicleId, {
    kind: "PHONE",
    pairingCodeHash: hashToken(code),
    pairingExpiresAt: expiresAt,
  });
  return { code, expiresAt };
}

/** Returns the token of a physical GPS once; only its hash is stored. */
export async function issueHardwareToken(vehicleId: string): Promise<string> {
  const token = generateToken();
  await replaceDevice(vehicleId, {
    kind: "HARDWARE",
    tokenHash: hashToken(token),
    pairedAt: new Date(),
  });
  return token;
}

export async function revokeDevice(vehicleId: string): Promise<void> {
  await getDb().device.updateMany({ where: { vehicleId }, data: noDevice });
}

export type Pairing = { token: string; vehicle: { name: string; plate: string } };

/** Trades a pairing code for a device token. The code works once. */
export async function pairDevice(typedCode: string, ipKey: string): Promise<Pairing> {
  const release = await reserveAttempt(
    `pair:ip:${ipKey}`,
    ipKey === "direct" ? MAX_PAIR_FAILURES_SHARED : MAX_PAIR_FAILURES_PER_IP,
  );
  const code = normalisePairingCode(typedCode);
  if (!isPairingCode(code)) throw new InvalidCodeError();

  const token = generateToken();
  // A single UPDATE: of two simultaneous requests, the second no longer finds the code.
  const [device] = await getDb().device.updateManyAndReturn({
    where: { pairingCodeHash: hashToken(code), pairingExpiresAt: { gt: new Date() } },
    data: {
      tokenHash: hashToken(token),
      pairingCodeHash: null,
      pairingExpiresAt: null,
      pairedAt: new Date(),
    },
    select: { vehicleId: true },
  });
  if (!device) throw new InvalidCodeError();
  await release();

  const vehicle = await getDb().vehicle.findUniqueOrThrow({
    where: { id: device.vehicleId },
    select: { name: true, plate: true },
  });
  return { token, vehicle };
}
