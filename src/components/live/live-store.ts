import { create } from "zustand";
import type { AlertView } from "@/modules/alerts/domain";
import type { LiveEvent, LiveVehicle } from "@/modules/tracking/types";

export type Connection = "connecting" | "live" | "lost";

type LiveStore = {
  connection: Connection;
  /** False until the first snapshot arrives. */
  ready: boolean;
  vehicles: Record<string, LiveVehicle>;
  /** Ordered by vehicle name. */
  vehicleIds: string[];
  pendingAlerts: number;
  /** Alerts that arrived while the panel is open and have not been dismissed; newest first. */
  incoming: AlertView[];
  receive: (event: LiveEvent) => void;
  setConnection: (connection: Connection) => void;
  dismiss: (alertId: string) => void;
};

const MAX_INCOMING = 4;

export const useLiveStore = create<LiveStore>((set) => ({
  connection: "connecting",
  ready: false,
  vehicles: {},
  vehicleIds: [],
  pendingAlerts: 0,
  incoming: [],

  receive: (event) =>
    set((store) => {
      switch (event.type) {
        case "snapshot":
          return {
            connection: "live",
            ready: true,
            vehicles: Object.fromEntries(event.vehicles.map((v) => [v.id, v])),
            vehicleIds: event.vehicles.map((v) => v.id),
            pendingAlerts: event.pendingAlerts,
          };
        case "state": {
          const vehicle = store.vehicles[event.vehicleId];
          if (!vehicle) return store;
          const updated = { ...vehicle, state: event.state };
          return { vehicles: { ...store.vehicles, [vehicle.id]: updated } };
        }
        case "alert":
          return {
            pendingAlerts: store.pendingAlerts + 1,
            incoming: [event.alert, ...store.incoming].slice(0, MAX_INCOMING),
          };
      }
    }),
  setConnection: (connection) => set({ connection }),
  dismiss: (alertId) =>
    set((store) => ({ incoming: store.incoming.filter((alert) => alert.id !== alertId) })),
}));
