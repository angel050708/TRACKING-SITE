import { getDb } from "./db";
import { AppError } from "./errors";

const WINDOW_MS = 15 * 60_000;

export class TooManyAttemptsError extends AppError {
  constructor() {
    super(
      "TOO_MANY_ATTEMPTS",
      429,
      "Demasiados intentos. Espera 15 minutos y vuelve a probar.",
      "rate limited",
    );
  }
}

/** Throws when `key` has reached `max` failures in the last 15 minutes. */
export async function assertNotLimited(key: string, max: number): Promise<void> {
  const since = new Date(Date.now() - WINDOW_MS);
  const failures = await getDb().failedAttempt.count({ where: { key, at: { gte: since } } });
  if (failures >= max) throw new TooManyAttemptsError();
}

export async function recordFailure(...keys: string[]): Promise<void> {
  await getDb().failedAttempt.createMany({ data: keys.map((key) => ({ key })) });
}

export async function clearFailures(key: string): Promise<void> {
  await getDb().failedAttempt.deleteMany({ where: { key } });
}
