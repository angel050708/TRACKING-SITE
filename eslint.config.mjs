import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const noDatabase = {
  regex: "(^|/)(platform/db|generated/prisma/client)(/|$)",
  message: "Las pantallas no consultan la base: usa las funciones de src/modules.",
};
const noServer = {
  regex: "(^|/)(platform|generated/prisma/client)(/|$)",
  message: "domain.ts debe ser puro.",
};

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    ".next/**",
    "next-env.d.ts",
    ".data/**",
    "docs/**",
    "src/generated/**",
    "movil/**",
  ]),
  { rules: { "@typescript-eslint/no-explicit-any": "error" } },
  {
    files: ["src/app/**", "src/components/**"],
    rules: { "no-restricted-imports": ["error", { patterns: [noDatabase] }] },
  },
  {
    files: ["src/modules/**/domain.ts", "src/modules/**/domain/**/*.ts"],
    rules: { "no-restricted-imports": ["error", { patterns: [noServer] }] },
  },
]);
