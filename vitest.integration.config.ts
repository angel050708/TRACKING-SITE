import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Needs `pnpm db:start`. Every file shares one database, so files run one at a time. TEST_DB picks another
// database (its name must start with "tracking_test") when two runs must not collide.
const server = process.env.TEST_PG ?? "tracking@127.0.0.1:5544";
const DATABASE_URL = `postgresql://${server}/${process.env.TEST_DB ?? "tracking_test"}`;
process.env.DATABASE_URL = DATABASE_URL; // for global-setup
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "server-only": fileURLToPath(new URL("./tests/empty.ts", import.meta.url)),
    },
  },
  test: {
    include: ["tests/integration/**/*.test.ts"],
    globalSetup: ["./tests/integration/global-setup.ts"],
    env: { DATABASE_URL },
    environment: "node",
    fileParallelism: false,
  },
});
