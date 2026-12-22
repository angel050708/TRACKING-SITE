import { readFileSync } from "node:fs";
import { metresNearest, pointAt, routePath, type Path } from "../prisma/seed-data/routes";
import { getDb } from "../src/platform/db";
import { getEnv } from "../src/platform/env";

// Drives the seeded vehicles along their routes and reports through the public API, like real devices.

const EVERY_S = 2;

type Entry = { plate: string; token: string; route: string };

type Car = Entry & {
  path: Path;
  metres: number;
  speedKmh: number;
  limitKmh: number;
  battery: number | null;
  /** Ticks left standing still, or driving above the limit. */
  stopped: number;
  speeding: number;
};

const random = (min: number, max: number) => min + Math.random() * (max - min);
const chance = (probability: number) => Math.random() < probability;

/** Each vehicle resumes where it was last seen, so it does not teleport. */
async function load(entry: Entry): Promise<Car> {
  const vehicle = await getDb().vehicle.findUniqueOrThrow({
    where: { plate: entry.plate },
    include: { state: true },
  });
  const path = routePath(entry.route, "loop");
  const { state } = vehicle;
  return {
    ...entry,
    path,
    metres: state ? metresNearest(path, [state.lng, state.lat]) : 0,
    speedKmh: 0,
    limitKmh: vehicle.speedLimitKmh,
    battery: state?.battery ?? null,
    stopped: 0,
    speeding: 0,
  };
}

function move(car: Car) {
  if (car.stopped > 0) {
    car.stopped -= 1;
    car.speedKmh = 0;
    return;
  }
  if (chance(0.008)) car.stopped = Math.round(random(8, 30));
  if (car.speeding > 0) car.speeding -= 1;
  else if (chance(0.004)) car.speeding = 15;
  const target = car.speeding
    ? car.limitKmh + random(8, 18)
    : random(25, Math.min(55, car.limitKmh - 3));
  car.speedKmh += (target - car.speedKmh) * 0.35;
  const before = car.metres;
  car.metres = (car.metres + (car.speedKmh / 3.6) * EVERY_S) % car.path.length;
  // Arriving at the far end or back at the depot means a longer stop.
  const half = car.path.length / 2;
  if (car.metres < before || (before < half && car.metres >= half)) car.stopped = 45;
}

/** False when the token is no longer valid. */
async function send(car: Car): Promise<boolean> {
  const { lng, lat, heading } = pointAt(car.path, car.metres);
  const response = await fetch(new URL("/api/v1/positions", getEnv().APP_URL), {
    method: "POST",
    headers: { authorization: `Bearer ${car.token}`, "content-type": "application/json" },
    body: JSON.stringify({
      positions: [
        {
          lng,
          lat,
          heading,
          speedKmh: Math.round(car.speedKmh * 10) / 10,
          accuracyM: 6,
          battery: car.battery,
          recordedAt: Date.now(),
        },
      ],
    }),
  });
  if (!response.ok) console.error(`${car.plate}: ${response.status} ${await response.text()}`);
  return response.status !== 401;
}

async function main() {
  const entries = JSON.parse(readFileSync(".data/sim-tokens.json", "utf8")) as Entry[];
  let cars = await Promise.all(entries.map(load));
  await getDb().$disconnect();
  console.log(`Simulando ${cars.length} vehículos contra ${getEnv().APP_URL}. Ctrl+C para salir.`);

  while (cars.length > 0) {
    const started = Date.now();
    cars.forEach(move);
    const alive = await Promise.all(
      cars.map((car) =>
        send(car).catch((error: Error) => {
          console.error(`${car.plate}: ${error.message}`);
          return true;
        }),
      ),
    );
    cars = cars.filter((_, i) => alive[i]);
    await new Promise((r) => setTimeout(r, Math.max(0, EVERY_S * 1000 - (Date.now() - started))));
  }
  console.error("Ningún token es válido. Ejecuta pnpm db:seed.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
