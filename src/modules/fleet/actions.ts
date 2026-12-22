"use server";

import { revalidatePath } from "next/cache";
import QRCode from "qrcode";
import { requirePermission } from "@/modules/identity/session";
import { runAction, type ActionResult } from "@/platform/action-result";
import { getEnv } from "@/platform/env";
import { parseInput } from "@/platform/validation";
import { driverSchema, idSchema, vehicleSchema } from "./schemas";
import * as service from "./service";

/** Every change here needs `fleet:write` and refreshes the fleet screens. */
function manageFleet<T>(change: () => Promise<T>): Promise<ActionResult<T>> {
  return runAction(async () => {
    await requirePermission("fleet:write");
    const result = await change();
    revalidatePath("/flota", "layout");
    return result;
  });
}

export async function createVehicle(input: unknown): Promise<ActionResult> {
  return manageFleet(async () => {
    await service.createVehicle(parseInput(vehicleSchema, input));
    return undefined;
  });
}

export async function updateVehicle(id: unknown, input: unknown): Promise<ActionResult> {
  return manageFleet(async () => {
    await service.updateVehicle(parseInput(idSchema, id), parseInput(vehicleSchema, input));
    return undefined;
  });
}

export async function archiveVehicle(id: unknown): Promise<ActionResult> {
  return manageFleet(async () => {
    await service.archiveVehicle(parseInput(idSchema, id));
    return undefined;
  });
}

export async function restoreVehicle(id: unknown): Promise<ActionResult> {
  return manageFleet(async () => {
    await service.restoreVehicle(parseInput(idSchema, id));
    return undefined;
  });
}

export async function createDriver(input: unknown): Promise<ActionResult> {
  return manageFleet(async () => {
    await service.createDriver(parseInput(driverSchema, input));
    return undefined;
  });
}

export async function updateDriver(id: unknown, input: unknown): Promise<ActionResult> {
  return manageFleet(async () => {
    await service.updateDriver(parseInput(idSchema, id), parseInput(driverSchema, input));
    return undefined;
  });
}

export type PairingOffer = { code: string; expiresAt: number; url: string; qrSvg: string };

export async function startPairing(vehicleId: unknown): Promise<ActionResult<PairingOffer>> {
  return manageFleet(async () => {
    const { code, expiresAt } = await service.startPairing(parseInput(idSchema, vehicleId));
    const page = new URL("/rastreador", getEnv().APP_URL).href;
    // The code travels in the fragment, which browsers never send to the server or its logs.
    const qrSvg = await QRCode.toString(`${page}#${code}`, { type: "svg", margin: 1 });
    return { code, expiresAt: expiresAt.getTime(), url: page, qrSvg };
  });
}

export async function issueHardwareToken(
  vehicleId: unknown,
): Promise<ActionResult<{ token: string; endpoint: string }>> {
  return manageFleet(async () => ({
    token: await service.issueHardwareToken(parseInput(idSchema, vehicleId)),
    endpoint: new URL("/api/v1/positions", getEnv().APP_URL).href,
  }));
}

export async function revokeDevice(vehicleId: unknown): Promise<ActionResult> {
  return manageFleet(async () => {
    await service.revokeDevice(parseInput(idSchema, vehicleId));
    return undefined;
  });
}
