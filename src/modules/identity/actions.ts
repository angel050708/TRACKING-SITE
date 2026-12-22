"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { runAction, type ActionResult } from "@/platform/action-result";
import { requestIpKey } from "@/platform/request-ip";
import { parseInput } from "@/platform/validation";
import {
  changePasswordSchema,
  createUserSchema,
  loginSchema,
  resetPasswordSchema,
  updateUserSchema,
} from "./schemas";
import * as service from "./service";
import { createSession, getSessionTokenHash, requireActor, requirePermission } from "./session";

export type LoginState = { error?: string; email: string };

export async function signIn(_previous: LoginState, form: FormData): Promise<LoginState> {
  const result = await runAction(async () => {
    const input = parseInput(loginSchema, Object.fromEntries(form));
    const userId = await service.authenticate(input, requestIpKey(await headers()));
    await createSession(userId);
    redirect("/");
  });
  return { error: result.ok ? undefined : result.error, email: String(form.get("email") ?? "") };
}

/** Runs a user-management change and refreshes the list. */
async function manageUsers(change: () => Promise<unknown>): Promise<ActionResult> {
  return runAction(async () => {
    await requirePermission("users:write");
    await change();
    revalidatePath("/usuarios");
    return undefined;
  });
}

export async function createUser(input: unknown): Promise<ActionResult> {
  return manageUsers(() => service.createUser(parseInput(createUserSchema, input)));
}

export async function updateUser(input: unknown): Promise<ActionResult> {
  return manageUsers(() => service.updateUser(parseInput(updateUserSchema, input)));
}

export async function resetPassword(input: unknown): Promise<ActionResult> {
  return manageUsers(() => service.resetPassword(parseInput(resetPasswordSchema, input)));
}

export async function changeOwnPassword(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const actor = await requireActor();
    const passwords = parseInput(changePasswordSchema, input);
    await service.changeOwnPassword(actor.userId, passwords, await getSessionTokenHash());
    return undefined;
  });
}
