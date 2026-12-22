import { beforeEach, describe, expect, it } from "vitest";
import type { AlertView } from "@/modules/alerts/domain";
import { useLiveStore } from "./live-store";
import { liveState, vehicle } from "./test-data";

const initial = useLiveStore.getState();
const alert = (id: string) => ({ id }) as AlertView;
const { receive } = initial;

describe("live store", () => {
  beforeEach(() => {
    useLiveStore.setState(initial, true);
    receive({ type: "snapshot", vehicles: [vehicle("a"), vehicle("b")], pendingAlerts: 2 });
  });

  it("is live and ready after a snapshot", () => {
    const store = useLiveStore.getState();
    expect(store).toMatchObject({ connection: "live", ready: true, pendingAlerts: 2 });
    expect(store.vehicleIds).toEqual(["a", "b"]);
  });

  it("updates one vehicle and leaves the others untouched", () => {
    const before = useLiveStore.getState().vehicles;
    receive({ type: "state", vehicleId: "a", state: liveState({ speedKmh: 55 }) });
    const { vehicles } = useLiveStore.getState();
    expect(vehicles.a?.state?.speedKmh).toBe(55);
    expect(vehicles.b).toBe(before.b);
  });

  it("ignores states of vehicles it does not know", () => {
    const before = useLiveStore.getState().vehicles;
    receive({ type: "state", vehicleId: "z", state: liveState() });
    expect(useLiveStore.getState().vehicles).toBe(before);
  });

  it("counts new alerts, keeps the four newest and lets snapshots correct the count", () => {
    for (const id of ["1", "2", "3", "4", "5"]) receive({ type: "alert", alert: alert(id) });
    expect(useLiveStore.getState().pendingAlerts).toBe(7);
    expect(useLiveStore.getState().incoming.map(({ id }) => id)).toEqual(["5", "4", "3", "2"]);
    useLiveStore.getState().dismiss("5");
    expect(useLiveStore.getState().incoming).toHaveLength(3);
    receive({ type: "snapshot", vehicles: [], pendingAlerts: 0 });
    expect(useLiveStore.getState().pendingAlerts).toBe(0);
  });
});
