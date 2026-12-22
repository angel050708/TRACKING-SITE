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

/** An alert with what the list needs on top of the shared shape. */
export type AlertListItem = AlertView & { speedLimitKmh: number };

/** What happened, as a full phrase. */
export function alertPhrase(alert: AlertListItem): string {
  const geofence = alert.geofenceName ?? "una geocerca eliminada";
  switch (alert.type) {
    case "GEOFENCE_ENTER":
      return `Entró a ${geofence}`;
    case "GEOFENCE_EXIT":
      return `Salió de ${geofence}`;
    case "SPEEDING":
      return alert.value === null
        ? "Excedió la velocidad permitida"
        : `Llegó a ${Math.round(alert.value)} km/h, límite ${alert.speedLimitKmh}`;
    case "OFFLINE":
      return "Dejó de enviar señal";
    case "LOW_BATTERY":
      return alert.value === null
        ? "Batería baja en el dispositivo"
        : `Batería del dispositivo al ${Math.round(alert.value)} %`;
  }
}
