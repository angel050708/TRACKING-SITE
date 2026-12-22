import { FLEET, loadDemoFleet } from "../prisma/demo-fleet";
import { publishFleetChanged } from "../src/modules/tracking/live-bus";
import { getDb } from "../src/platform/db";
import { simulate } from "./simulator";

// Public demo: loads the fleet the first time, then keeps it moving. Never deletes anything.

const EVERY_S = 5;
const TIDY_EVERY_MS = 10 * 60_000;
const ATTENDED_AFTER_MS = 3 * 3_600_000;

/** Signs the demo's old alerts. It cannot sign in: it is inactive and its hash matches no password. */
async function demoOperator(): Promise<string> {
  const email = "operador-demo@tracking.local";
  const data = {
    name: "Marvin Castro",
    role: "OPERATOR",
    active: false,
    passwordHash: "-",
  } as const;
  const user = await getDb().user.upsert({
    where: { email },
    create: { email, ...data },
    update: data,
  });
  return user.id;
}

/** Visitors cannot acknowledge alerts, so the demo's operator does it for its own vehicles. */
async function attendOldAlerts(operatorId: string): Promise<void> {
  const { count } = await getDb().alert.updateMany({
    where: {
      acknowledgedAt: null,
      occurredAt: { lt: new Date(Date.now() - ATTENDED_AFTER_MS) },
      vehicle: { plate: { in: FLEET.map((plan) => plan.plate) } },
    },
    data: { acknowledgedAt: new Date(), acknowledgedById: operatorId },
  });
  if (count > 0) await publishFleetChanged();
}

async function main() {
  const target = process.env.SIM_TARGET;
  if (!target) throw new Error("Falta SIM_TARGET");
  const operatorId = await demoOperator();
  if ((await getDb().vehicle.count()) === 0) await loadDemoFleet(operatorId);
  setInterval(() => void attendOldAlerts(operatorId).catch(console.error), TIDY_EVERY_MS);
  await simulate(target, EVERY_S);
  process.exit(1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
