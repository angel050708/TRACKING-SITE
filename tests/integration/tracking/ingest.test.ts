import { beforeEach, describe, expect, it } from "vitest";
import { POST } from "@/app/api/v1/positions/route";
import { checkSilentVehicles, deleteExpired } from "@/modules/tracking/maintenance";
import { findDeviceVehicle, ingestPositions } from "@/modules/tracking/service";
import { getDb } from "@/platform/db";
import { resetDb } from "../reset";
import { createVehicle, point } from "./fixtures";

const NOW = Date.now();
const ago = (seconds: number) => NOW - seconds * 1000;

const post = (body: unknown, token = "tokenHAB1") =>
  POST(
    new Request("http://test/api/v1/positions", {
      method: "POST",
      headers: { authorization: `Bearer ${token}` },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );

beforeEach(resetDb);

describe("ingest", () => {
  it("sorts the batch and builds state and trip", async () => {
    const { id } = await createVehicle("HAB 1");
    const result = await ingestPositions(id, [
      point(ago(10), 200),
      point(ago(30), 0),
      point(ago(20), 100),
    ]);
    expect(result).toEqual({ accepted: 3, ignored: 0 });
    const state = await getDb().vehicleState.findUniqueOrThrow({ where: { vehicleId: id } });
    expect(state.recordedAt.getTime()).toBe(ago(10));
    const trip = await getDb().trip.findUniqueOrThrow({ where: { id: state.currentTripId! } });
    expect(trip.distanceM).toBeCloseTo(200, 0);
    expect(trip.startedAt.getTime()).toBe(ago(30));
  });

  it("ignores repeats and stores late positions without moving the state", async () => {
    const { id } = await createVehicle("HAB 1");
    await ingestPositions(id, [point(ago(20), 100)]);
    const result = await ingestPositions(id, [
      point(ago(20), 900),
      point(ago(40), 0),
      point(ago(40), 0),
    ]);
    expect(result).toEqual({ accepted: 1, ignored: 2 });
    expect(await getDb().position.count()).toBe(2);
    const state = await getDb().vehicleState.findUniqueOrThrow({ where: { vehicleId: id } });
    expect(state.recordedAt.getTime()).toBe(ago(20));
  });

  it("discards positions too old, too far ahead or too imprecise", async () => {
    const { id } = await createVehicle("HAB 1");
    const result = await ingestPositions(id, [
      point(ago(8 * 86_400)),
      point(NOW + 6 * 60_000),
      { ...point(ago(5)), accuracyM: 201 },
      { ...point(ago(4)), accuracyM: 200 },
    ]);
    expect(result).toEqual({ accepted: 1, ignored: 3 });
  });

  it("serialises two batches for one vehicle, even before it has any state", async () => {
    const { id } = await createVehicle("HAB 1");
    const batch = (from: number) =>
      Array.from({ length: 50 }, (_, i) => point(ago(200 - from - i * 2), (from + i * 2) * 10, 40));
    const [a, b] = await Promise.all([
      ingestPositions(id, batch(0)),
      ingestPositions(id, batch(1)),
    ]);
    expect(a.accepted + b.accepted).toBe(100);
    expect(await getDb().trip.count()).toBe(1);
    const state = await getDb().vehicleState.findUniqueOrThrow({ where: { vehicleId: id } });
    expect(state.recordedAt.getTime()).toBe(ago(101));
  });

  it("carries the speeding episode and geofence presence between batches", async () => {
    const { id } = await createVehicle("HAB 1");
    await getDb().geofence.create({
      data: { name: "Plantel", shape: "CIRCLE", points: [[-87.2, 14.08]], radiusM: 100 },
    });
    await ingestPositions(id, [point(ago(60), 0, 70)]);
    await ingestPositions(id, [point(ago(50), 300, 95)]);
    await ingestPositions(id, [point(ago(40), 400, 50)]);
    const alerts = await getDb().alert.findMany({ orderBy: { occurredAt: "asc" } });
    expect(alerts.map((a) => a.type)).toEqual(["SPEEDING", "GEOFENCE_EXIT"]);
    expect(alerts[0]!.value).toBe(95);
    expect(alerts[0]!.endedAt?.getTime()).toBe(ago(40));
  });
});

describe("POST /api/v1/positions", () => {
  it("accepts ISO and millisecond times", async () => {
    await createVehicle("HAB1", "tokenHAB1");
    const response = await post({
      positions: [
        { lat: 14, lng: -87, recordedAt: new Date(ago(20)).toISOString() },
        { lat: 14, lng: -87, recordedAt: ago(10), heading: 360, battery: 55.4 },
      ],
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ accepted: 2, ignored: 0 });
  });

  it("rejects unknown, revoked and archived devices with 401", async () => {
    const vehicle = await createVehicle("HAB1", "tokenHAB1");
    expect((await post({ positions: [point(NOW)] }, "other")).status).toBe(401);
    await getDb().vehicle.update({ where: { id: vehicle.id }, data: { archivedAt: new Date() } });
    expect((await post({ positions: [point(NOW)] })).status).toBe(401);
    await getDb().vehicle.update({ where: { id: vehicle.id }, data: { archivedAt: null } });
    await getDb().device.updateMany({ data: { tokenHash: null } });
    expect(await findDeviceVehicle("tokenHAB1")).toBeNull();
  });

  it("answers 400 to bad data, too many positions and oversized bodies", async () => {
    await createVehicle("HAB1", "tokenHAB1");
    const many = Array.from({ length: 501 }, (_, i) => point(ago(i)));
    for (const body of [
      "{",
      { positions: [] },
      { positions: many },
      { positions: [{ lat: 91, lng: 0, recordedAt: NOW }] },
      { positions: [{ lat: 14, lng: -87 }] },
      "x".repeat(300_000),
    ]) {
      expect((await post(body)).status).toBe(400);
    }
    expect(await getDb().position.count()).toBe(0);
  });
});

describe("maintenance", () => {
  it("opens one offline alert, closes the trip, and the next position ends the episode", async () => {
    const { id } = await createVehicle("HAB 1");
    await ingestPositions(id, [point(ago(60), 0, 90), point(ago(50), 200, 90)]);
    const later = Date.now() + 11 * 60_000;
    await Promise.all([checkSilentVehicles(later), checkSilentVehicles(later)]);
    await checkSilentVehicles(later);

    const offline = await getDb().alert.findMany({ where: { type: "OFFLINE" } });
    expect(offline).toHaveLength(1);
    expect((await getDb().trip.findFirstOrThrow()).endedAt?.getTime()).toBe(ago(50));
    const speeding = await getDb().alert.findFirstOrThrow({ where: { type: "SPEEDING" } });
    expect(speeding.endedAt?.getTime()).toBe(ago(50));

    await ingestPositions(id, [point(ago(1), 300)]);
    const [ended] = await getDb().alert.findMany({ where: { type: "OFFLINE" } });
    expect(ended!.endedAt).not.toBeNull();
    const state = await getDb().vehicleState.findUniqueOrThrow({ where: { vehicleId: id } });
    expect(state.openOfflineId).toBeNull();
  });

  it("does not report a revoked device as offline", async () => {
    const { id } = await createVehicle("HAB 1");
    await ingestPositions(id, [point(ago(10), 0, 0)]);
    await getDb().device.updateMany({ data: { tokenHash: null } });
    await checkSilentVehicles(Date.now() + 3_600_000);
    expect(await getDb().alert.count()).toBe(0);
  });

  it("deletes only expired history", async () => {
    const { id } = await createVehicle("HAB 1");
    await ingestPositions(id, [point(ago(10), 0)]);
    await getDb().position.create({
      data: {
        vehicleId: id,
        lat: 14,
        lng: -87,
        speedKmh: 0,
        recordedAt: new Date(ago(200 * 86_400)),
      },
    });
    await deleteExpired();
    expect(await getDb().position.count()).toBe(1);
    expect(await getDb().trip.count()).toBe(1);
  });
});
