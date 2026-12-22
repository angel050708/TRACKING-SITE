import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import type { Prisma } from "../src/generated/prisma/client";
import { addDays, dayStart, toDay } from "../src/lib/time";
import type { VehicleKind } from "../src/modules/fleet/domain";
import { listGeofences } from "../src/modules/geofences/queries";
import {
  advance,
  type EnginePosition,
  type EngineResult,
} from "../src/modules/tracking/domain/engine";
import { publishFleetChanged } from "../src/modules/tracking/live-bus";
import { checkSilentVehicles } from "../src/modules/tracking/maintenance";
import { hashPassword } from "../src/platform/auth/password";
import { generateToken, hashToken } from "../src/platform/auth/token";
import { getDb } from "../src/platform/db";
import { DEPOT, pointAt, routePath } from "./seed-data/routes";

const HISTORY_DAYS = 7;
const REPORT_EVERY_S = 10;
const HOUR = 3_600_000;
const MINUTE = 60_000;
const now = Date.now();

type Plan = {
  name: string;
  plate: string;
  kind: VehicleKind;
  speedLimitKmh: number;
  driver: string | null;
  routes: string[];
  /** A phone reports its battery; a GPS unit does not. */
  phone?: boolean;
  signal?: "lost" | "never";
};

const FLEET: Plan[] = [
  {
    name: "Pick-up de reparto",
    plate: "HAB 1234",
    kind: "PICKUP",
    speedLimitKmh: 70,
    driver: "Carlos Mejía",
    routes: ["Multiplaza", "Hospital Escuela", "Colonia Miraflores"],
  },
  {
    name: "Panel de entregas",
    plate: "HBC 4821",
    kind: "VAN",
    speedLimitKmh: 60,
    driver: "José Martínez",
    routes: ["Colonia Kennedy", "Ciudad Universitaria", "Loarque"],
    phone: true,
  },
  {
    name: "Camión de carga",
    plate: "AAK 7310",
    kind: "TRUCK",
    speedLimitKmh: 60,
    driver: "Wilmer Reyes",
    routes: ["Mercado de Comayagüela", "Carretera al sur", "Parque Central"],
  },
  {
    name: "Camión refrigerado",
    plate: "AAL 2096",
    kind: "TRUCK",
    speedLimitKmh: 60,
    driver: "Nelson Flores",
    routes: ["Carretera al sur", "Mercado de Comayagüela", "Colonia Kennedy"],
  },
  {
    name: "Moto de mensajería",
    plate: "MAF 5518",
    kind: "MOTORCYCLE",
    speedLimitKmh: 60,
    driver: "Kevin Zelaya",
    routes: ["Parque Central", "Hospital Escuela", "Aeropuerto Toncontín"],
    phone: true,
  },
  {
    name: "Turismo de gerencia",
    plate: "HCN 9043",
    kind: "CAR",
    speedLimitKmh: 80,
    driver: "Daniela Cruz",
    routes: ["Santa Lucía", "Multiplaza", "El Hatillo"],
    phone: true,
  },
  {
    name: "Pick-up de soporte",
    plate: "PDF 3377",
    kind: "PICKUP",
    speedLimitKmh: 70,
    driver: "Óscar Hernández",
    routes: ["El Hatillo", "Colonia Miraflores"],
    signal: "lost",
  },
  {
    name: "Panel nueva",
    plate: "HDE 6150",
    kind: "VAN",
    speedLimitKmh: 60,
    driver: null,
    routes: [],
    signal: "never",
  },
];

/** Small deterministic generator so every seed tells a similar story. */
function randomizer(seed: number) {
  let state = seed;
  return (min = 0, max = 1) => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return min + (((t ^ (t >>> 14)) >>> 0) / 4294967296) * (max - min);
  };
}
type Random = ReturnType<typeof randomizer>;

type Day = {
  plan: Plan;
  random: Random;
  positions: EnginePosition[];
  clock: number;
  battery: number;
};

function report(day: Day, place: { lng: number; lat: number; heading?: number }, speedKmh: number) {
  const jitter = () => day.random(-0.00002, 0.00002);
  day.battery = Math.max(3, day.battery - 0.02);
  day.positions.push({
    recordedAt: Math.round(day.clock),
    lng: place.lng + jitter(),
    lat: place.lat + jitter(),
    speedKmh: Math.round(speedKmh * 10) / 10,
    heading: place.heading ?? null,
    battery: day.plan.phone ? Math.round(day.battery) : null,
  });
}

function park(day: Day, place: { lng: number; lat: number }, minutes: number) {
  const until = day.clock + minutes * MINUTE;
  // The device reports for a few minutes and then the vehicle is switched off.
  for (let i = 0; i < 10 && day.clock < until; i++, day.clock += 30_000) report(day, place, 0);
  day.clock = until;
}

function drive(day: Day, routeName: string, direction: "out" | "back") {
  const { random, plan } = day;
  const path = routePath(routeName, direction);
  const speeds = random() < 0.03 ? random(0.4, 0.6) : null;
  let metres = 0;
  let speed = 0;
  report(day, pointAt(path, 0), 0);
  while (metres < path.length) {
    day.clock += REPORT_EVERY_S * 1000;
    const speeding = speeds !== null && Math.abs(metres / path.length - speeds) < 0.12;
    const target = speeding
      ? plan.speedLimitKmh + random(9, 20)
      : random(22, Math.min(55, plan.speedLimitKmh - 3));
    speed = speeding ? target : (speed + target) / 2;
    const stoppedAtLight = !speeding && random() < 0.03;
    if (!stoppedAtLight) metres += (speed / 3.6) * REPORT_EVERY_S;
    report(day, pointAt(path, metres), stoppedAtLight ? 0 : speed);
  }
  day.clock += REPORT_EVERY_S * 1000;
}

/** Leaves the depot, serves two destinations with stops too short to end the trip, and returns. */
function outing(day: Day) {
  const { plan, random } = day;
  let route = plan.routes[0]!;
  for (let leg = 0; leg < 2; leg++) {
    route = plan.routes[Math.floor(random(0, plan.routes.length))]!;
    drive(day, route, "out");
    park(day, pointAt(routePath(route, "out"), Infinity), random(1, 2));
    drive(day, route, "back");
    if (leg === 0) park(day, pointAt(routePath(route, "back"), Infinity), random(1, 2));
  }
  return route;
}

/** One working day: outings from the depot until the afternoon; Saturdays end at noon. */
function workDay(day: Day, date: string) {
  const { plan, random } = day;
  const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
  if (weekday === 0) return null;
  day.clock = dayStart(date) + random(7, 8.5) * HOUR;
  day.battery = 96;
  // The messenger forgot the charger on two days.
  if (plan.kind === "MOTORCYCLE" && (weekday === 3 || weekday === 6)) day.battery = 22;

  const lastStart = dayStart(date) + (weekday === 6 ? 11 : 16) * HOUR;
  let route = plan.routes[0]!;
  while (day.clock < lastStart) {
    route = outing(day);
    park(day, pointAt(routePath(route, "back"), Infinity), random(12, 45));
  }
  return route;
}

/** Every position of one vehicle up to its cut-off, and the route it ended on. */
function buildTrack(plan: Plan, index: number) {
  const day: Day = { plan, random: randomizer(index + 1), positions: [], clock: 0, battery: 96 };
  const cutoff = plan.signal === "lost" ? now - 2 * HOUR : now;
  let route = plan.routes[0]!;
  for (let back = HISTORY_DAYS; back >= 0; back--) {
    const last = workDay(day, addDays(toDay(now), -back));
    route = last ?? route;
  }
  const positions = day.positions.filter((p) => p.recordedAt <= cutoff);
  const final = positions.at(-1)!;
  // Active vehicles were heard from just now.
  if (!plan.signal && final.recordedAt < now - MINUTE) {
    positions.push({ ...final, recordedAt: now, speedKmh: 0 });
  }
  return { positions, route };
}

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

async function seedVehicles() {
  const vehicles = [];
  for (const plan of FLEET) {
    const token = generateToken();
    const vehicle = await getDb().vehicle.create({
      data: {
        name: plan.name,
        plate: plan.plate,
        kind: plan.kind,
        speedLimitKmh: plan.speedLimitKmh,
        driver: plan.driver ? { create: { name: plan.driver } } : undefined,
        device:
          plan.signal === "never"
            ? undefined
            : {
                create: {
                  kind: plan.phone ? "PHONE" : "HARDWARE",
                  tokenHash: hashToken(token),
                  pairedAt: new Date(now - HISTORY_DAYS * 24 * HOUR),
                },
              },
      },
    });
    vehicles.push({ plan, vehicle, token });
  }
  return vehicles;
}

async function seedGeofences(ids: Map<string, string>) {
  const only = (...plates: string[]) => ({
    create: plates.map((plate) => ({ vehicleId: ids.get(plate)! })),
  });
  const fences: Prisma.GeofenceCreateInput[] = [
    {
      name: "Plantel Central",
      shape: "CIRCLE",
      points: [DEPOT],
      radiusM: 200,
      onEnter: false,
      vehicles: only("AAK 7310", "AAL 2096", "PDF 3377"),
    },
    { name: "Aeropuerto Toncontín", shape: "CIRCLE", points: [[-87.2172, 14.0608]], radiusM: 700 },
    {
      name: "Centro de Tegucigalpa",
      shape: "POLYGON",
      points: [
        [-87.2125, 14.11],
        [-87.201, 14.1105],
        [-87.2, 14.1015],
        [-87.212, 14.101],
      ],
      onExit: false,
      vehicles: only("AAK 7310", "AAL 2096"),
    },
  ];
  for (const data of fences) await getDb().geofence.create({ data });
}

async function storeRun(vehicleId: string, result: EngineResult, receivedAt: number) {
  const db = getDb();
  const date = (at: number | null) => (at === null ? null : new Date(at));
  const rows = result.track.map((p) => ({
    vehicleId,
    lat: p.lat,
    lng: p.lng,
    speedKmh: p.speedKmh,
    heading: p.heading,
    recordedAt: new Date(p.recordedAt),
  }));
  for (let i = 0; i < rows.length; i += 5000) {
    await db.position.createMany({ data: rows.slice(i, i + 5000) });
  }
  await db.trip.createMany({
    data: result.trips.map((trip) => ({
      ...trip,
      vehicleId,
      startedAt: new Date(trip.startedAt),
      endedAt: date(trip.endedAt),
    })),
  });
  await db.alert.createMany({
    data: result.openedAlerts.map((alert) => ({
      ...alert,
      vehicleId,
      occurredAt: new Date(alert.occurredAt),
      endedAt: date(alert.endedAt),
    })),
  });
  await db.geofencePresence.createMany({
    data: result.presences.map((p) => ({ ...p, vehicleId, since: new Date(p.since) })),
  });
  const { trip, speeding, recordedAt, motionSince, ...state } = result.state!;
  await db.vehicleState.create({
    data: {
      ...state,
      vehicleId,
      recordedAt: new Date(recordedAt),
      motionSince: new Date(motionSince),
      receivedAt: new Date(receivedAt),
      currentTripId: trip?.id ?? null,
      openSpeedingId: speeding?.id ?? null,
    },
  });
}

/** An operator has already dealt with most of what is older than a day. */
async function acknowledgeOld(userId: string) {
  await getDb().$executeRaw`
    UPDATE alert SET acknowledged_at = occurred_at + interval '20 minutes',
                     acknowledged_by_id = ${userId}::uuid
    WHERE occurred_at < ${new Date(now - 24 * HOUR)} AND random() < 0.93`;
}

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("La semilla borra la flota: no se ejecuta en producción.");
  }
  const db = getDb();
  await db.$executeRaw`TRUNCATE driver, vehicle, device, position, vehicle_state, trip, geofence,
    geofence_vehicle, geofence_presence, alert RESTART IDENTITY CASCADE`;

  const [, operator] = await seedUsers();
  const vehicles = await seedVehicles();
  await seedGeofences(new Map(vehicles.map((v) => [v.vehicle.plate, v.vehicle.id])));
  const geofences = await listGeofences({ onlyActive: true });

  const simulated = [];
  for (const [index, { plan, vehicle, token }] of vehicles.entries()) {
    if (plan.signal === "never") continue;
    const { positions, route } = buildTrack(plan, index);
    const result = advance({
      vehicle,
      geofences,
      positions,
      state: null,
      presences: [],
      newId: randomUUID,
    });
    const receivedAt = plan.signal === "lost" ? positions.at(-1)!.recordedAt : now;
    await storeRun(vehicle.id, result, receivedAt);
    if (!plan.signal) simulated.push({ plate: plan.plate, token, route });
  }
  // Raises the "no signal" alert and closes the trip of the vehicle that went quiet.
  await checkSilentVehicles(now);
  await acknowledgeOld(operator!.id);

  mkdirSync(".data", { recursive: true });
  writeFileSync(".data/sim-tokens.json", JSON.stringify(simulated, null, 2));
  await publishFleetChanged();

  const [positions, trips, alerts, pending] = await Promise.all([
    db.position.count(),
    db.trip.count(),
    db.alert.groupBy({ by: ["type"], _count: true }),
    db.alert.count({ where: { acknowledgedAt: null } }),
  ]);
  console.log(`Listo: ${vehicles.length} vehículos, ${positions} posiciones, ${trips} viajes.`);
  console.log(`Alertas: ${alerts.map((a) => `${a.type} ${a._count}`).join(", ")}.`);
  console.log(`Sin atender: ${pending}.`);
  await db.$disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
