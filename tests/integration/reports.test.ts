import { afterAll, beforeEach, expect, it } from "vitest";
import { getDailyDistance, getReportRows } from "@/modules/reports/queries";
import { getDb } from "@/platform/db";
import { resetDb } from "./reset";

beforeEach(resetDb);
afterAll(() => getDb().$disconnect());

const at = (local: string) => new Date(`${local}:00-06:00`);
const range = (from: string, to = from) => ({ preset: "personalizado" as const, from, to });

const addVehicle = (name: string, archived = false) =>
  getDb().vehicle.create({
    data: { name, plate: name, kind: "CAR", archivedAt: archived ? new Date() : null },
  });

const addTrip = (vehicleId: string, start: Date, end: Date | null, distanceM: number) =>
  getDb().trip.create({
    data: {
      vehicleId,
      startedAt: start,
      endedAt: end,
      startLat: 14,
      startLng: -87,
      endLat: 14,
      endLng: -87,
      distanceM,
      maxSpeedKmh: distanceM / 100,
    },
  });

it("assigns a trip across midnight to the day it started", async () => {
  const { id } = await addVehicle("Uno");
  await addTrip(id, at("2026-12-10T23:30"), at("2026-12-11T00:30"), 8000);
  await addTrip(id, at("2026-12-11T08:00"), at("2026-12-11T08:15"), 2000);
  await getDb().alert.create({
    data: {
      type: "OFFLINE",
      vehicleId: id,
      lat: 14,
      lng: -87,
      occurredAt: at("2026-12-11T00:00"),
    },
  });

  expect(await getReportRows(range("2026-12-10"))).toEqual([
    {
      vehicleId: id,
      name: "Uno",
      plate: "Uno",
      trips: 1,
      distanceM: 8000,
      drivingMs: 3_600_000,
      maxSpeedKmh: 80,
      alerts: 0,
    },
  ]);
  expect(await getReportRows(range("2026-12-11"))).toMatchObject([
    { trips: 1, distanceM: 2000, drivingMs: 900_000, alerts: 1 },
  ]);
  expect(await getDailyDistance(range("2026-12-10", "2026-12-11"))).toEqual({
    [id]: { "2026-12-10": 8000, "2026-12-11": 2000 },
  });
});

it("counts an open trip up to the last position", async () => {
  const { id } = await addVehicle("Uno");
  const trip = await addTrip(id, at("2026-12-10T10:00"), null, 500);
  const seen = at("2026-12-10T10:20");
  await getDb().vehicleState.create({
    data: {
      vehicleId: id,
      lat: 14,
      lng: -87,
      speedKmh: 30,
      recordedAt: seen,
      receivedAt: seen,
      motion: "MOVING",
      motionSince: seen,
      currentTripId: trip.id,
    },
  });
  expect(await getReportRows(range("2026-12-10"))).toMatchObject([{ drivingMs: 1_200_000 }]);
});

it("shows idle vehicles with zeros and archived ones only with activity", async () => {
  await addVehicle("Activo");
  await addVehicle("Archivado quieto", true);
  const old = await addVehicle("Archivado con viaje", true);
  await addTrip(old.id, at("2026-12-10T09:00"), at("2026-12-10T09:30"), 1000);
  const rows = await getReportRows(range("2026-12-10"));
  expect(rows.map((row) => [row.name, row.trips])).toEqual([
    ["Activo", 0],
    ["Archivado con viaje", 1],
  ]);
});
