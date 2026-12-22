"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/modules/identity/session";
import { runAction, type ActionResult } from "@/platform/action-result";
import { deleteGeofence, saveGeofence, setGeofenceActive } from "./service";

function write(body: () => Promise<unknown>): Promise<ActionResult> {
  return runAction(async () => {
    await requirePermission("geofences:write");
    await body();
    revalidatePath("/geocercas");
    return undefined;
  });
}

export async function saveGeofenceAction(input: unknown): Promise<ActionResult> {
  return write(() => saveGeofence(input));
}

export async function setGeofenceActiveAction(input: unknown): Promise<ActionResult> {
  return write(() => setGeofenceActive(input));
}

export async function deleteGeofenceAction(input: unknown): Promise<ActionResult> {
  return write(() => deleteGeofence(input));
}
