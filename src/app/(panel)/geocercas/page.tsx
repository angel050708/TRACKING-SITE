import { GeofencesScreen } from "@/components/geofences/geofences-screen";
import { listVehicleOptions } from "@/modules/fleet/queries";
import { listGeofences } from "@/modules/geofences/queries";
import { requirePermission } from "@/modules/identity/session";

export const metadata = { title: "Geocercas" };

export default async function GeofencesPage() {
  await requirePermission("geofences:write");
  const [geofences, vehicles] = await Promise.all([listGeofences(), listVehicleOptions()]);
  return <GeofencesScreen geofences={geofences} vehicles={vehicles} />;
}
