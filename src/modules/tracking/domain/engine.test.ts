import { describe, expect, it } from "vitest";
import type { GeofenceView } from "@/modules/geofences/domain";
import { advance, type EnginePosition, type EngineResult, type EngineRun } from "./engine";

const T0 = Date.parse("2026-12-01T08:00:00-06:00");
const LAT = 14.08;
/** Degrees of longitude for one metre at this latitude. */
const METRE = 1 / 107_850;

/** A position `seconds` after T0, `metres` east of the origin. */
const at = (seconds: number, metres = 0, extra: Partial<EnginePosition> = {}): EnginePosition => ({
  recordedAt: T0 + seconds * 1000,
  lat: LAT,
  lng: -87.2 + metres * METRE,
  speedKmh: 0,
  ...extra,
});

function engine(overrides: Partial<EngineRun> = {}) {
  let ids = 0;
  const run: EngineRun = {
    vehicle: { id: "v1", speedLimitKmh: 60, driverId: "d1" },
    state: null,
    presences: [],
    geofences: [],
    positions: [],
    newId: () => `id${++ids}`,
    ...overrides,
  };
  return (...positions: EnginePosition[]): EngineResult => {
    const result = advance({ ...run, positions });
    run.state = result.state;
    const known = new Map(run.presences.map((p) => [p.geofenceId, p]));
    for (const p of result.presences) known.set(p.geofenceId, p);
    run.presences = [...known.values()];
    return result;
  };
}

const moving = (seconds: number, metres: number, speedKmh = 36) =>
  at(seconds, metres, { speedKmh });

describe("first position", () => {
  it("sets the state without trip or alerts when stopped", () => {
    const { state, trips, openedAlerts } = engine()(at(0));
    expect(state).toMatchObject({ motion: "STOPPED", motionSince: T0, speedKmh: 0 });
    expect(trips).toEqual([]);
    expect(openedAlerts).toEqual([]);
  });

  it("starts a trip when already moving", () => {
    const { trips } = engine()(moving(0, 0));
    expect(trips).toMatchObject([{ startedAt: T0, endedAt: null, driverId: "d1", distanceM: 0 }]);
  });

  it("treats 5 km/h as moving and less as stopped", () => {
    expect(engine()(moving(0, 0, 5)).state!.motion).toBe("MOVING");
    expect(engine()(moving(0, 0, 4.9)).state!.motion).toBe("STOPPED");
  });
});

describe("trips", () => {
  it("ends when the vehicle stopped, at that place, after 3 minutes stopped", () => {
    const run = engine();
    run(moving(0, 0), moving(10, 100), at(20, 150));
    expect(run(at(199, 150)).trips).toEqual([]);
    const [trip] = run(at(200, 152)).trips;
    expect(trip!.endedAt).toBe(T0 + 20_000);
    expect(trip!.endLng).toBeCloseTo(-87.2 + 150 * METRE, 7);
    expect(trip!.distanceM).toBeCloseTo(150, 0);
  });

  it("adds no distance from jitter while stopped", () => {
    const run = engine();
    run(moving(0, 0), moving(10, 100), at(20, 100));
    run(at(30, 108), at(40, 92), at(50, 110));
    expect(run(moving(60, 200)).trips[0]!.distanceM).toBeCloseTo(200, 0);
  });

  it("continues the same trip after a short stop", () => {
    const run = engine();
    run(moving(0, 0), at(30, 100));
    const { trips, state } = run(moving(150, 200));
    expect(trips).toMatchObject([{ id: "id1", endedAt: null }]);
    expect(state!.motionSince).toBe(T0 + 150_000);
  });

  it("closes a stopped trip and opens another when the next report is moving much later", () => {
    const run = engine();
    run(moving(0, 0), at(30, 100));
    const { trips } = run(moving(300, 200));
    expect(trips).toMatchObject([
      { id: "id1", endedAt: T0 + 30_000 },
      { id: "id2", endedAt: null, startedAt: T0 + 300_000 },
    ]);
  });

  it("closes at the last known position after more than 10 minutes without data", () => {
    const run = engine();
    run(moving(0, 0), moving(60, 500));
    const { trips } = run(moving(60 + 601, 5000));
    expect(trips[0]).toMatchObject({ id: "id1", endedAt: T0 + 60_000 });
    expect(trips[0]!.distanceM).toBeCloseTo(500, 0);
    expect(trips[1]).toMatchObject({ id: "id2", distanceM: 0 });
  });

  it("keeps the trip across exactly 10 minutes", () => {
    const run = engine();
    run(moving(0, 0));
    expect(run(moving(600, 1000)).trips).toMatchObject([{ id: "id1", endedAt: null }]);
  });

  it("ends a stopped trip at the stop when data goes missing", () => {
    const run = engine();
    run(moving(0, 0), at(30, 100));
    const { trips, state } = run(at(1000, 100));
    expect(trips).toMatchObject([{ endedAt: T0 + 30_000 }]);
    expect(state!.motionSince).toBe(T0 + 1_000_000);
  });

  it("skips positions that are not newer than the state", () => {
    const run = engine();
    run(moving(10, 100));
    const { track, state } = run(moving(5, 0), moving(10, 900));
    expect(track).toEqual([]);
    expect(state!.recordedAt).toBe(T0 + 10_000);
  });
});

describe("speeding", () => {
  it("opens one alert above the margin, tracks the maximum and closes at the limit", () => {
    const run = engine();
    expect(run(moving(0, 0, 65)).openedAlerts).toEqual([]);
    const { openedAlerts } = run(moving(10, 100, 66), moving(20, 300, 90), moving(30, 500, 70));
    expect(openedAlerts).toMatchObject([{ type: "SPEEDING", value: 90, endedAt: null }]);
    const { alertChanges, state } = run(moving(40, 600, 60));
    expect(alertChanges).toEqual([{ id: openedAlerts[0]!.id, value: 90, endedAt: T0 + 40_000 }]);
    expect(state!.speeding).toBeNull();
  });

  it("reports a new maximum for an episode opened earlier", () => {
    const run = engine();
    const [alert] = run(moving(0, 0, 70)).openedAlerts;
    expect(run(moving(10, 100, 95)).alertChanges).toEqual([
      { id: alert!.id, value: 95, endedAt: null },
    ]);
    expect(run(moving(20, 200, 80)).alertChanges).toEqual([]);
  });

  it("collapses an episode that starts and ends in one batch", () => {
    const { openedAlerts, alertChanges } = engine()(moving(0, 0, 80), moving(10, 100, 40));
    expect(openedAlerts).toMatchObject([{ value: 80, endedAt: T0 + 10_000 }]);
    expect(alertChanges).toEqual([]);
  });

  it("closes the episode at the last data before a gap", () => {
    const run = engine();
    const [alert] = run(moving(0, 0, 80)).openedAlerts;
    const { alertChanges, openedAlerts } = run(moving(700, 100, 80));
    expect(alertChanges).toEqual([{ id: alert!.id, value: 80, endedAt: T0 }]);
    expect(openedAlerts).toHaveLength(1);
  });
});

describe("geofences", () => {
  const fence = (overrides: Partial<GeofenceView> = {}): GeofenceView => ({
    id: "g1",
    name: "Plantel",
    area: { shape: "CIRCLE", center: [-87.2, LAT], radiusM: 100 },
    onEnter: true,
    onExit: true,
    active: true,
    vehicleIds: [],
    ...overrides,
  });

  it("only records presence on the first known position, then alerts on changes", () => {
    const run = engine({ geofences: [fence()] });
    const first = run(at(0, 0));
    expect(first.openedAlerts).toEqual([]);
    expect(first.presences).toEqual([{ geofenceId: "g1", inside: true, since: T0 }]);
    expect(run(at(10, 50)).presences).toEqual([]);
    expect(run(moving(20, 300)).openedAlerts).toMatchObject([
      { type: "GEOFENCE_EXIT", geofenceId: "g1" },
    ]);
    expect(run(moving(30, 0)).openedAlerts).toMatchObject([{ type: "GEOFENCE_ENTER" }]);
  });

  it("alerts when the vehicle stops just across the line, but not while it stays parked", () => {
    const run = engine({ geofences: [fence()] });
    run(moving(0, 300));
    expect(run(at(10, 95)).openedAlerts).toMatchObject([{ type: "GEOFENCE_ENTER" }]);
    expect(run(at(20, 105), at(30, 95), at(40, 105)).openedAlerts).toEqual([]);
    expect(run(moving(50, 120)).openedAlerts).toMatchObject([{ type: "GEOFENCE_EXIT" }]);
  });

  it("tracks presence without alerting when the direction is off", () => {
    const run = engine({ geofences: [fence({ onExit: false })] });
    run(at(0, 0));
    const { openedAlerts, presences } = run(moving(10, 300));
    expect(openedAlerts).toEqual([]);
    expect(presences).toMatchObject([{ inside: false }]);
  });

  it("ignores fences for other vehicles and inactive ones", () => {
    const run = engine({
      geofences: [fence({ vehicleIds: ["v2"] }), fence({ id: "g2", active: false })],
    });
    run(at(0, 0));
    expect(run(at(10, 300))).toMatchObject({ presences: [], openedAlerts: [] });
  });
});

describe("battery", () => {
  it("alerts once below 15 and rearms only above 25", () => {
    const run = engine();
    const report = (seconds: number, battery: number) => run(at(seconds, 0, { battery }));
    expect(report(0, 15).openedAlerts).toEqual([]);
    expect(report(1, 14).openedAlerts).toMatchObject([{ type: "LOW_BATTERY", value: 14 }]);
    expect(report(2, 10).openedAlerts).toEqual([]);
    expect(report(3, 25).openedAlerts).toEqual([]);
    expect(report(4, 12).openedAlerts).toEqual([]);
    expect(report(5, 26).state!.lowBattery).toBe(false);
    expect(report(6, 14).openedAlerts).toHaveLength(1);
  });

  it("keeps the last reading when a position has none", () => {
    const run = engine();
    run(at(0, 0, { battery: 70 }));
    expect(run(at(1)).state!.battery).toBe(70);
  });
});

describe("missing speed and heading", () => {
  const noSpeed = (seconds: number, metres: number, extra: Partial<EnginePosition> = {}) =>
    at(seconds, metres, { speedKmh: null, ...extra });
  const derived = (...positions: EnginePosition[]) => engine()(...positions).state!;

  it("derives them from the previous position", () => {
    const state = derived(noSpeed(0, 0), noSpeed(10, 100));
    expect(state.speedKmh).toBeCloseTo(36, 0);
    expect(state.heading).toBe(90);
  });

  it("is zero for the first position, within the noise, and after a gap", () => {
    expect(derived(noSpeed(0, 0)).speedKmh).toBe(0);
    expect(derived(noSpeed(0, 0), noSpeed(2, 4)).speedKmh).toBe(0);
    expect(derived(noSpeed(0, 0), noSpeed(2, 20, { accuracyM: 30 })).speedKmh).toBe(0);
    expect(derived(noSpeed(0, 0), noSpeed(700, 9000)).speedKmh).toBe(0);
  });

  it("keeps the previous speed for tiny time steps and impossible jumps", () => {
    expect(derived(moving(0, 0), noSpeed(0.001, 50)).speedKmh).toBe(36);
    expect(derived(moving(0, 0), noSpeed(2, 5000)).speedKmh).toBe(36);
  });
});
