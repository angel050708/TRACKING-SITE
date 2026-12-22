import { getDb } from "@/platform/db";
import { assertNotLimited } from "@/platform/rate-limit";

/**
 * Counts an attempt before it is checked, so simultaneous requests cannot all slip under the limit.
 * The attempt stays as a failure unless the returned function is called.
 */
export async function reserveAttempt(key: string, max: number): Promise<() => Promise<void>> {
  const db = getDb();
  const { id } = await db.failedAttempt.create({ data: { key }, select: { id: true } });
  const release = async () => {
    await db.failedAttempt.deleteMany({ where: { id } });
  };
  try {
    await assertNotLimited(key, max + 1); // the count includes this attempt
  } catch (error) {
    await release(); // a refused attempt must not prolong the lockout
    throw error;
  }
  return release;
}
