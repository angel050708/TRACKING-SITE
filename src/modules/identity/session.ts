import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { generateToken, hashToken } from "@/platform/auth/token";
import { getDb } from "@/platform/db";
import { getEnv } from "@/platform/env";
import { ForbiddenError } from "@/platform/errors";
import { can, type Actor, type Permission } from "./domain";

const HOUR_MS = 3_600_000;
const SESSION_HOURS = 14 * 24;

// `__Host-` requires HTTPS, so plain-http development uses an unprefixed name.
const isSecure = () => getEnv().APP_URL.startsWith("https://");
const cookieName = () => (isSecure() ? "__Host-session" : "session");

export async function createSession(userId: string, hours = SESSION_HOURS): Promise<void> {
  const token = generateToken();
  const expiresAt = new Date(Date.now() + hours * HOUR_MS);
  await getDb().session.create({ data: { userId, tokenHash: hashToken(token), expiresAt } });
  (await cookies()).set(cookieName(), token, {
    httpOnly: true,
    secure: isSecure(),
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(cookieName())?.value;
  if (token) await getDb().session.deleteMany({ where: { tokenHash: hashToken(token) } });
  jar.delete({ name: cookieName(), path: "/", secure: isSecure() });
}

/** Stored hash of the session making this request, to keep it while ending the others. */
export async function getSessionTokenHash(): Promise<string | null> {
  const token = (await cookies()).get(cookieName())?.value;
  return token ? hashToken(token) : null;
}

/** The signed-in user, or null. One query per request, however many components ask. */
export const getActor = cache(async (): Promise<Actor | null> => {
  const token = (await cookies()).get(cookieName())?.value;
  if (!token) return null;
  const session = await getDb().session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: true },
  });
  if (!session || session.expiresAt <= new Date() || !session.user.active) return null;
  const { id, name, email, role } = session.user;
  return { userId: id, name, email, role };
});

/** For pages: sends visitors without a session to the login. */
export async function requireActor(): Promise<Actor> {
  return (await getActor()) ?? redirect("/ingresar");
}

/** For Server Actions and pages with restricted content: session plus permission. */
export async function requirePermission(permission: Permission): Promise<Actor> {
  const actor = await requireActor();
  if (!can(actor.role, permission)) {
    throw new ForbiddenError(`${actor.role} lacks ${permission}`);
  }
  return actor;
}
