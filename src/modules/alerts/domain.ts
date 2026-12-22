export type AlertType = "GEOFENCE_ENTER" | "GEOFENCE_EXIT" | "SPEEDING" | "OFFLINE" | "LOW_BATTERY";

export const ALERT_TYPE_LABELS: Record<AlertType, string> = {
  GEOFENCE_ENTER: "Entró a geocerca",
  GEOFENCE_EXIT: "Salió de geocerca",
  SPEEDING: "Exceso de velocidad",
  OFFLINE: "Sin señal",
  LOW_BATTERY: "Batería baja",
};

/** Times are epoch milliseconds so the same shape travels through props and the live stream. */
export type AlertView = {
  id: string;
  type: AlertType;
  vehicleId: string;
  vehicleName: string;
  plate: string;
  geofenceName: string | null;
  lng: number;
  lat: number;
  value: number | null;
  occurredAt: number;
  endedAt: number | null;
  acknowledgedAt: number | null;
  acknowledgedByName: string | null;
};
