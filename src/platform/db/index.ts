import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "@/generated/prisma/client";
import { getEnv } from "../env";

// Reused across Next.js dev hot reloads so each reload doesn't open a new connection pool.
const globalForDb = globalThis as unknown as { db?: PrismaClient };

export function getDb(): PrismaClient {
  globalForDb.db ??= new PrismaClient({
    adapter: new PrismaPg({
      connectionString: getEnv().DATABASE_URL,
      // The adapter writes dates as UTC without an offset, so the session must read them as UTC.
      options: "-c TimeZone=UTC",
      max: 12,
      connectionTimeoutMillis: 5_000, // under a flood, fail soon instead of queueing without end
    }),
  });
  return globalForDb.db;
}

/** The client inside a transaction; service functions that must join one take this type. */
export type Tx = Prisma.TransactionClient;

/** True when `error` is a unique-constraint violation. */
export function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}
