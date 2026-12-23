import { defineConfig } from "vitest/config";

export default defineConfig({
  // Without this, Vite climbs to the panel's PostCSS configuration.
  css: { postcss: {} },
  test: { include: ["src/**/*.test.ts"] },
});
