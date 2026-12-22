import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { listGeofences } from "@/modules/geofences/queries";
import { deleteGeofence, saveGeofence, setGeofenceActive } from "@/modules/geofences/service";
import { getDb } from "@/platform/db";
import { resetDb } from "./reset";

const circle = { shape: "CIRCLE" as const, center: [-87.2, 14.08], radiusM: 200 };
let vehicles: string[] = [];

beforeEach(async () => {
  await resetDb();
  vehicles = [];
  for (const plate of ["AAA 1", "BBB 2"]) {
    const vehicle = await getDb().vehicle.create({ data: { name: plate, plate, kind: "CAR" } });
    vehicles.push(vehicle.id);
  }
});

afterAll(() => getDb().$disconnect());

const input = (changes: object = {}) => ({
  name: "Plantel",
  area: circle,
  onEnter: true,
  onExit: true,
  wholeFleet: true,
  vehicleIds: [],
  ...changes,
});

const addPresences = (geofenceId: string) =>
  getDb().geofencePresence.createMany({
    data: vehicles.map((vehicleId) => ({ geofenceId, vehicleId, inside: true, since: new Date() })),
  });

const present = async () =>
  (await getDb().geofencePresence.findMany()).map((row) => row.vehicleId).sort();

describe("saveGeofence", () => {
  it("creates and returns circles and polygons as the app reads them", async () => {
    const ring = [
      [-87.2, 14.08],
      [-87.199, 14.08],
      [-87.199, 14.081],
    ];
    await saveGeofence(input({ name: "  A  " }));
    await saveGeofence(
      input({
        name: "B",
        area: { shape: "POLYGON", ring },
        wholeFleet: false,
        vehicleIds: [vehicles[0]],
      }),
    );
    const [first, second] = await listGeofences();
    expect(first).toMatchObject({ name: "A", area: circle, vehicleIds: [] });
    expect(second).toMatchObject({
      area: { shape: "POLYGON", ring },
      vehicleIds: [vehicles[0]],
    });
  });

  it.each([
    [{ name: "   " }, "name"],
    [{ name: "x".repeat(61) }, "name"],
    [{ area: { ...circle, radiusM: 10 } }, "area"],
    [{ area: { ...circle, center: [200, 14] } }, "area.center.0"],
    [{ wholeFleet: false }, "vehicleIds"],
    [{ wholeFleet: false, vehicleIds: ["0190c1a2-0000-7000-8000-000000000001"] }, "vehicleIds"],
  ])("rejects %o", async (changes, path) => {
    await expect(saveGeofence(input(changes))).rejects.toMatchObject({
      issues: [expect.objectContaining({ path })],
    });
    expect(await getDb().geofence.count()).toBe(0);
  });

  it("keeps presences when neither area nor vehicles shrink", async () => {
    const id = await saveGeofence(input());
    await addPresences(id);
    await saveGeofence(input({ id, name: "Otro nombre", onExit: false }));
    expect(await present()).toEqual([...vehicles].sort());
  });

  it("drops all presences when the area changes", async () => {
    const id = await saveGeofence(input());
    await addPresences(id);
    await saveGeofence(input({ id, area: { ...circle, radiusM: 300 } }));
    expect(await present()).toEqual([]);
  });

  it("drops only the presences of removed vehicles", async () => {
    const id = await saveGeofence(input());
    await addPresences(id);
    await saveGeofence(input({ id, wholeFleet: false, vehicleIds: [vehicles[0]] }));
    expect(await present()).toEqual([vehicles[0]]);
  });
});

it("forgets presences when switched off, and keeps alerts when deleted", async () => {
  const id = await saveGeofence(input());
  await addPresences(id);
  await setGeofenceActive({ id, active: false });
  expect(await present()).toEqual([]);

  await getDb().alert.create({
    data: {
      type: "GEOFENCE_EXIT",
      vehicleId: vehicles[0]!,
      geofenceId: id,
      lat: 14,
      lng: -87,
      occurredAt: new Date(),
    },
  });
  await deleteGeofence({ id });
  expect(await getDb().geofence.count()).toBe(0);
  expect(await getDb().alert.findFirst()).toMatchObject({ geofenceId: null });
});
