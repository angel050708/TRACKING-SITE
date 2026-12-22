import { execSync } from "node:child_process";

export default function setup() {
  // DATABASE_URL comes from vitest.integration.config.ts.
  execSync("pnpm exec prisma migrate deploy", { stdio: "pipe" });
}
