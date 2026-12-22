import { hash, verify } from "@node-rs/argon2";

// Argon2id (the library default algorithm): 32 MiB, 3 passes, 1 lane. Node runs at most four at once, so a
// flood of logins stays near 128 MiB, inside the memory limit of the container.
const ARGON2 = { memoryCost: 32_768, timeCost: 3, parallelism: 1 } as const;

/** Argon2id hash of a password in PHC string form. */
export function hashPassword(password: string): Promise<string> {
  return hash(password, ARGON2);
}

let dummyHash: Promise<string> | undefined;

/**
 * Checks a password; with no stored hash (unknown account) it still runs one Argon2 verification,
 * so the response time does not reveal whether the account exists.
 */
export async function verifyPassword(
  storedHash: string | null,
  password: string,
): Promise<boolean> {
  dummyHash ??= hashPassword("contraseña-ficticia-para-igualar-tiempos");
  try {
    const ok = await verify(storedHash ?? (await dummyHash), password);
    return storedHash !== null && ok;
  } catch {
    return false; // a malformed stored hash is a failed login, not a crash
  }
}
