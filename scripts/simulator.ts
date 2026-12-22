import { setTimeout as sleep } from "node:timers/promises";
import { FLEET, type Plan } from "../prisma/demo-fleet";
import { metresNearest, pointAt, routePath, type Path } from "../prisma/seed-data/routes";
import { distanceM } from "../src/lib/geo";
import { generateToken, hashToken } from "../src/platform/auth/token";
import { getDb } from "../src/platform/db";

// Drives the demo vehicles along real streets and reports through the public API, like real devices.

const STILL_EVERY_S = 30;

type Car = {
  plan: Plan;
  token: string;
  battery: number;
  path: Path;
  metres: number;
  speedKmh: number;
  /** Seconds left standing still, or driving above the limit. */
  stoppedFor: number;
  speedingFor: number;
  silentFor: number;
  arrived: boolean;
};

const random = (min: number, max: number) => min + Math.random() * (max - min);
const pickRoute = ({ routes }: Plan) =>
  routePath(routes[Math.floor(Math.random() * routes.length)]!, "loop");

/** Gives the vehicle a new device token and resumes on the route nearest to where it was last seen. */
async function start(plan: Plan): Promise<Car | null> {
  const vehicle = await getDb().vehicle.findFirst({
    where: { plate: plan.plate, archivedAt: null },
    include: { state: true },
  });
  if (!vehicle) return null;
  const token = generateToken();
  const device = {
    kind: plan.phone ? ("PHONE" as const) : ("HARDWARE" as const),
    tokenHash: hashToken(token),
    pairingCodeHash: null,
    pairingExpiresAt: null,
    pairedAt: new Date(),
  };
  await getDb().device.upsert({
    where: { vehicleId: vehicle.id },
    create: { vehicleId: vehicle.id, ...device },
    update: device,
  });

  const { state } = vehicle;
  let path = pickRoute(plan);
  let metres = 0;
  if (state) {
    const seen: [number, number] = [state.lng, state.lat];
    const options = plan.routes.map((name) => {
      const route = routePath(name, "loop");
      const at = metresNearest(route, seen);
      const { lng, lat } = pointAt(route, at);
      return { route, at, away: distanceM(seen, [lng, lat]) };
    });
    options.sort((a, b) => a.away - b.away);
    path = options[0]!.route;
    metres = options[0]!.at;
  }
  return {
    plan,
    token,
    battery: state?.battery ?? 90,
    path,
    metres,
    speedKmh: 0,
    stoppedFor: 0,
    speedingFor: 0,
    silentFor: 0,
    arrived: metres >= path.length / 2,
  };
}

function drive(car: Car, seconds: number) {
  if (car.stoppedFor > 0) {
    car.stoppedFor -= seconds;
    car.speedKmh = 0;
    return;
  }
  if (Math.random() < 0.004 * seconds) car.stoppedFor = random(10, 40); // traffic light
  if (car.speedingFor > 0) car.speedingFor -= seconds;
  else if (Math.random() < 0.0004 * seconds) car.speedingFor = 30;
  const limit = car.plan.speedLimitKmh;
  const target = car.speedingFor > 0 ? limit + random(8, 18) : random(25, Math.min(55, limit - 3));
  car.speedKmh += (target - car.speedKmh) * Math.min(1, 0.18 * seconds);
  car.metres += (car.speedKmh / 3.6) * seconds;

  if (!car.arrived && car.metres >= car.path.length / 2) {
    car.arrived = true;
    car.stoppedFor = random(45, 120); // quick delivery: the trip goes on
  } else if (car.metres >= car.path.length) {
    // Back at the depot, long enough for the trip to end; then somewhere else.
    car.path = pickRoute(car.plan);
    car.metres = 0;
    car.arrived = false;
    car.stoppedFor = random(240, 600);
  }
  car.battery = car.battery <= 20 ? 95 : car.battery - 0.0006 * seconds;
}

/** False when the token is no longer valid, for example because a real device was paired. */
async function report(car: Car, url: URL): Promise<boolean> {
  const { lng, lat, heading } = pointAt(car.path, car.metres);
  const position = {
    lng,
    lat,
    heading,
    speedKmh: Math.round(car.speedKmh * 10) / 10,
    accuracyM: 6,
    battery: car.plan.phone ? Math.round(car.battery) : null,
    recordedAt: Date.now(),
  };
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { authorization: `Bearer ${car.token}`, "content-type": "application/json" },
      body: JSON.stringify({ positions: [position] }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) console.error(`${car.plan.plate}: ${response.status}`);
    return response.status !== 401;
  } catch (error) {
    console.error(`${car.plan.plate}: ${(error as Error).message}`);
    return true;
  }
}

/** Runs until no vehicle can report. `target` is the address of the site. */
export async function simulate(target: string, everySeconds: number): Promise<void> {
  const url = new URL("/api/v1/positions", target);
  const plans = FLEET.filter((plan) => !plan.signal);
  let cars = (await Promise.all(plans.map(start))).filter((car) => car !== null);
  console.log(`Simulando ${cars.length} vehículos contra ${target}.`);

  while (cars.length > 0) {
    const began = Date.now();
    const reports = cars.map(async (car) => {
      const wasStill = car.speedKmh === 0;
      drive(car, everySeconds);
      car.silentFor += everySeconds;
      if (wasStill && car.speedKmh === 0 && car.silentFor < STILL_EVERY_S) return true;
      car.silentFor = 0;
      return report(car, url);
    });
    const alive = await Promise.all(reports);
    cars = cars.filter((_, i) => alive[i]);
    await sleep(Math.max(0, everySeconds * 1000 - (Date.now() - began)));
  }
  console.error("Ningún vehículo de prueba puede reportar. Revisa que existan y vuelve a iniciar.");
}
