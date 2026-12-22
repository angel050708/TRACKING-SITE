import { z } from "zod";

const flag = z
  .enum(["0", "1"])
  .default("0")
  .transform((value) => value === "1");

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  APP_URL: z.url().default("http://localhost:3000"),
  RETENTION_DAYS: z.coerce.number().int().min(1).default(180),
  TRUST_PROXY: flag,
  /** Shows "Ver demo" at the login: anyone may enter with a read-only account. */
  DEMO_MODE: flag,
});

export type Env = z.output<typeof envSchema>;

let cached: Env | undefined;

/** Validated environment; read on first use so importing a module never needs it. */
export function getEnv(): Env {
  cached ??= envSchema.parse(process.env);
  return cached;
}
