import type { LiveState, LiveVehicle } from "@/modules/tracking/types";

export const liveState = (over: Partial<LiveState> = {}): LiveState => ({
  lng: -87.2,
  lat: 14.08,
  speedKmh: 40,
  heading: 90,
  battery: 80,
  recordedAt: Date.now(),
  receivedAt: Date.now(),
  motion: "MOVING",
  motionSince: Date.now() - 12 * 60_000,
  ...over,
});

export const vehicle = (id: string, over: Partial<LiveVehicle> = {}): LiveVehicle => ({
  id,
  name: `Vehículo ${id}`,
  plate: `HAA ${id}`,
  kind: "PICKUP",
  speedLimitKmh: 60,
  driverName: null,
  state: null,
  ...over,
});
