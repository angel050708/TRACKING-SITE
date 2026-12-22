import { beforeEach, describe, expect, it } from "vitest";
import { subscribe } from "@/modules/tracking/live-hub";
import { publishFleetChanged } from "@/modules/tracking/live-bus";
import { getDayHistory, getDayStrips, getLiveFleet } from "@/modules/tracking/queries";
import { ingestPositions } from "@/modules/tracking/service";
import type { LiveEvent } from "@/modules/tracking/types";
import { dayStart } from "@/lib/time";
import { getDb } from "@/platform/db";
import { resetDb } from "../reset";
import { createVehicle, point } from "./fixtures";

const DAY = "2026-12-01";
const START = dayStart(DAY);
const HOUR = 3_600_000;

beforeEach(resetDb);

describe("getLiveFleet", () => {
  it("lists vehicles by name without the archived ones", async () => {
    const b = await createVehicle("HBB 2");
    await createVehicle("HAA 1");
    const gone = await createVehicle("HCC 3");
    await getDb().vehicle.update({ where: { id: gone.id }, data: { archivedAt: new Date() } });
    await ingestPositions(b.id, [point(Date.now() - 1000)]);
    const fleet = await getLiveFleet();
    expect(fleet.map((v) => v.plate)).toEqual(["HAA 1", "HBB 2"]);
    expect(fleet[0]!.state).toBeNull();
    expect(fleet[1]!.state).toMatchObject({ motion: "MOVING", speedKmh: 36 });
  });
});

describe("day queries", () => {
  const addTrip = (vehicleId: string, startedAt: number, endedAt: number | null) =>
    getDb().trip.create({
      data: {
        vehicleId,
        startedAt: new Date(startedAt),
        endedAt: endedAt === null ? null : new Date(endedAt),
        startLat: 14,
        startLng: -87,
        endLat: 14,
        endLng: -87,
      },
    });

  it("clips overlapping trips to the day and leaves other days out", async () => {
    const { id } = await createVehicle("HAB 1");
    await addTrip(id, START - HOUR, START + HOUR);
    await addTrip(id, START + 23 * HOUR, START + 25 * HOUR);
    await addTrip(id, START - 3 * HOUR, START - 2 * HOUR);
    const strips = await getDayStrips([id, "not-a-uuid"], DAY);
    expect(Object.keys(strips)).toEqual([id]);
    expect(strips[id]!.drives).toEqual([
      { from: START, to: START + HOUR },
      { from: START + 23 * HOUR, to: START + 24 * HOUR },
    ]);
  });

  it("runs an open trip until its last position", async () => {
    const { id } = await createVehicle("HAB 1");
    const now = Date.now();
    await ingestPositions(id, [point(now - 60_000, 0), point(now - 30_000, 100)]);
    const history = await getDayHistory(id, new Date(now - 6 * HOUR).toISOString().slice(0, 10));
    expect(history!.trips).toMatchObject([{ endedAt: null }]);
    expect(history!.strip.drives[0]!.to).toBeLessThanOrEqual(now - 30_000);
  });

  it("thins positions to 5000 keeping the first and the last", async () => {
    const { id } = await createVehicle("HAB 1");
    for (const total of [5000, 12_345]) {
      await getDb().position.deleteMany();
      await getDb().position.createMany({
        data: Array.from({ length: total }, (_, i) => ({
          vehicleId: id,
          lat: 14,
          lng: -87,
          speedKmh: 1,
          recordedAt: new Date(START + i * 1000),
        })),
      });
      const { points } = (await getDayHistory(id, DAY))!;
      expect(points.length).toBeLessThanOrEqual(5000);
      expect(points.length).toBeGreaterThan(2000);
      expect(points[0]!.t).toBe(START);
      expect(points.at(-1)!.t).toBe(START + (total - 1) * 1000);
    }
  });

  it("returns null for bad arguments", async () => {
    const { id } = await createVehicle("HAB 1");
    expect(await getDayHistory("abc", DAY)).toBeNull();
    expect(await getDayHistory(id, "2026-02-31")).toBeNull();
    expect(await getDayHistory("00000000-0000-7000-8000-000000000000", DAY)).toBeNull();
  });
});

describe("live hub", () => {
  it("sends a snapshot, then states and alerts, then a new snapshot on fleet changes", async () => {
    const { id } = await createVehicle("HAB 1");
    const events: LiveEvent[] = [];
    const unsubscribe = await subscribe((event) => events.push(event));
    expect(events).toMatchObject([{ type: "snapshot", pendingAlerts: 0 }]);

    await ingestPositions(id, [point(Date.now() - 1000, 0, 90)]);
    await expect.poll(() => events.map((e) => e.type)).toEqual(["snapshot", "state", "alert"]);

    await publishFleetChanged();
    await publishFleetChanged();
    await expect.poll(() => events.length, { timeout: 3000 }).toBe(4);
    expect(events[3]).toMatchObject({ type: "snapshot", pendingAlerts: 1 });
    unsubscribe();
  });
});
