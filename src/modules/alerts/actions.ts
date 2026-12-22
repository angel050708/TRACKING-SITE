"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/modules/identity/session";
import { runAction, type ActionResult } from "@/platform/action-result";
import { acknowledgeAlert, acknowledgeAll } from "./service";

function acknowledge(body: (userId: string) => Promise<unknown>): Promise<ActionResult> {
  return runAction(async () => {
    const actor = await requirePermission("alerts:acknowledge");
    await body(actor.userId);
    revalidatePath("/alertas");
    return undefined;
  });
}

export async function acknowledgeAlertAction(input: unknown): Promise<ActionResult> {
  return acknowledge((userId) => acknowledgeAlert(userId, input));
}

export async function acknowledgeAllAction(input: unknown): Promise<ActionResult> {
  return acknowledge((userId) => acknowledgeAll(userId, input));
}
