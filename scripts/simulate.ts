import { getEnv } from "../src/platform/env";
import { simulate } from "./simulator";

// Development: moves the seeded fleet against the local site. Ctrl+C to leave.
simulate(getEnv().APP_URL, 2).catch((error) => {
  console.error(error);
  process.exit(1);
});
