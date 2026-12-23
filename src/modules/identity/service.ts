import { getDb, isUniqueViolation, type Tx } from "@/platform/db";
import { hashPassword, verifyPassword } from "@/platform/auth/password";
import { getEnv } from "@/platform/env";
import { AppError, ConflictError, NotFoundError, ValidationError } from "@/platform/errors";
import { clearFailures } from "@/platform/rate-limit";
import { reserveAttempt } from "./attempts";
import type { Role } from "./domain";

const MAX_FAILURES_PER_EMAIL = 5;
// From every address together: slows a distributed guess without letting one stranger lock the owner out.
const MAX_FAILURES_PER_EMAIL_TOTAL = 60;
const MAX_FAILURES_PER_IP = 30;

export class InvalidCredentialsError extends AppError {
  constructor() {
    super(
      "INVALID_CREDENTIALS",
      401,
      "El correo o la contraseña no son correctos.",
      "invalid credentials",
    );
  }
}

const emailKey = (email: string) => `login:email:${email}`;

/** Returns the user id for a right email and password; otherwise the same error for every reason. */
export async function authenticate(
  input: { email: string; password: string },
  ipKey: string,
): Promise<string> {
  const email = input.email.trim().toLowerCase();
  // "direct" is shared by everyone: limiting it would let one person lock all the others out.
  const releaseIp =
    ipKey === "direct" ? undefined : await reserveAttempt(`login:ip:${ipKey}`, MAX_FAILURES_PER_IP);
  await reserveAttempt(emailKey(email), MAX_FAILURES_PER_EMAIL_TOTAL);
  const pairKey = `${emailKey(email)}:${ipKey}`;
  await reserveAttempt(pairKey, MAX_FAILURES_PER_EMAIL);

  const user = await getDb().user.findUnique({ where: { email } });
  const usable = user?.active ? user : null;
  const matches = await verifyPassword(usable?.passwordHash ?? null, input.password);
  if (!usable || !matches) throw new InvalidCredentialsError();

  await clearFailures(emailKey(email));
  await clearFailures(pairKey);
  await releaseIp?.();
  return usable.id;
}

const DEMO_EMAIL = "demo@tracking.local";
const MAX_DEMO_ENTRIES_PER_IP = 20;

/** The shared read-only account of the public demo. Its hash matches no password. */
export async function enterDemo(ipKey: string): Promise<string> {
  if (!getEnv().DEMO_MODE) throw new NotFoundError("demo mode is off");
  // Entries are never released, so this counts visits and bounds how many sessions one person creates.
  if (ipKey !== "direct") await reserveAttempt(`demo:ip:${ipKey}`, MAX_DEMO_ENTRIES_PER_IP);
  const safe = { role: "VIEWER", active: true, passwordHash: "-" } as const;
  const user = await getDb().user.upsert({
    where: { email: DEMO_EMAIL },
    create: { email: DEMO_EMAIL, name: "Visitante", ...safe },
    update: safe,
  });
  return user.id;
}

export async function createUser(input: {
  name: string;
  email: string;
  role: Role;
  password: string;
}): Promise<string> {
  const { password, ...data } = input;
  const passwordHash = await hashPassword(password);
  try {
    const user = await getDb().user.create({
      data: { ...data, email: data.email.trim().toLowerCase(), passwordHash },
    });
    return user.id;
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    throw new ValidationError("duplicate email", [
      { path: "email", message: "Ya hay un usuario con ese correo." },
    ]);
  }
}

/** Fails when the change would leave nobody able to manage users. */
async function assertAnotherAdmin(tx: Tx, userId: string): Promise<void> {
  const others = await tx.user.count({
    where: { role: "ADMIN", active: true, id: { not: userId } },
  });
  if (others === 0) {
    throw new ConflictError("last administrator", {
      publicMessage:
        "Es el único administrador activo. Nombra otro administrador antes de cambiarlo.",
    });
  }
}

export async function updateUser(input: {
  id: string;
  name: string;
  role: Role;
  active: boolean;
}): Promise<void> {
  const { id, ...data } = input;
  await getDb().$transaction(async (tx) => {
    // One user change at a time, so two requests cannot each remove the other's "last other admin".
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('tracking:admins'))`;
    const user = await tx.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundError("user");
    const losesAdmin =
      user.role === "ADMIN" && user.active && (data.role !== "ADMIN" || !data.active);
    if (losesAdmin) await assertAnotherAdmin(tx, id);
    await tx.user.update({ where: { id }, data });
    if (data.role !== user.role || !data.active) {
      await tx.session.deleteMany({ where: { userId: id } });
    }
  });
}

/** An administrator sets a new password; every session of that user ends. */
export async function resetPassword(input: { id: string; password: string }): Promise<void> {
  const passwordHash = await hashPassword(input.password);
  const db = getDb();
  const user = await db.user.findUnique({ where: { id: input.id } });
  if (!user) throw new NotFoundError("user");
  await db.$transaction([
    db.user.update({ where: { id: user.id }, data: { passwordHash } }),
    db.session.deleteMany({ where: { userId: user.id } }),
  ]);
  await clearFailures(emailKey(user.email));
}

/** Own password: needs the current one. Keeps the session in use and ends the others. */
export async function changeOwnPassword(
  userId: string,
  input: { current: string; password: string },
  keepTokenHash: string | null,
): Promise<void> {
  const db = getDb();
  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user) throw new NotFoundError("user");
  await reserveAttempt(emailKey(user.email), MAX_FAILURES_PER_EMAIL);
  if (!(await verifyPassword(user.passwordHash, input.current))) {
    throw new ValidationError("wrong current password", [
      { path: "current", message: "La contraseña actual no es correcta." },
    ]);
  }
  const passwordHash = await hashPassword(input.password);
  await db.$transaction(async (tx) => {
    // Only over the password just checked: an administrator's reset in between must win.
    const { count } = await tx.user.updateMany({
      where: { id: userId, passwordHash: user.passwordHash },
      data: { passwordHash },
    });
    if (count === 0) throw new ConflictError("password changed meanwhile");
    await tx.session.deleteMany({
      where: { userId, ...(keepTokenHash && { tokenHash: { not: keepTokenHash } }) },
    });
  });
  await clearFailures(emailKey(user.email));
}
