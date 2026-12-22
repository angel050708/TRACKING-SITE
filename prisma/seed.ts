import { hashPassword } from "../src/platform/auth/password";
import { getDb } from "../src/platform/db";
import { loadDemoFleet } from "./demo-fleet";

// Development data: replaces the fleet and creates the two test accounts of .env.

async function seedUsers() {
  const accounts = [
    { key: "ADMIN", name: "Ana Lucía Pineda" },
    { key: "OPERATOR", name: "Marvin Castro" },
  ] as const;
  const users = [];
  for (const { key, name } of accounts) {
    const email = process.env[`SEED_${key}_EMAIL`]?.toLowerCase();
    const password = process.env[`SEED_${key}_PASSWORD`];
    if (!email || !password) throw new Error(`Faltan SEED_${key}_EMAIL y SEED_${key}_PASSWORD`);
    const data = { name, role: key, active: true, passwordHash: await hashPassword(password) };
    users.push(
      await getDb().user.upsert({ where: { email }, create: { email, ...data }, update: data }),
    );
  }
  return users;
}

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("La semilla borra la flota: no se ejecuta en producción.");
  }
  const db = getDb();
  await db.$executeRaw`TRUNCATE driver, vehicle, device, position, vehicle_state, trip, geofence,
    geofence_vehicle, geofence_presence, alert RESTART IDENTITY CASCADE`;
  const [, operator] = await seedUsers();
  await loadDemoFleet(operator!.id);
  await db.$disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
