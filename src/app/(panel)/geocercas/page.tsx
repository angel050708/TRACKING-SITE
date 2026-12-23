import { GeofencesScreen } from "@/components/geofences/geofences-screen";
import { listVehicleOptions } from "@/modules/fleet/queries";
import { listGeofences } from "@/modules/geofences/queries";
import { can } from "@/modules/identity/domain";
import { requirePermission } from "@/modules/identity/session";

export const metadata = { title: "Geocercas" };

export default async function GeofencesPage() {
  const actor = await requirePermission("fleet:read");
  const [geofences, vehicles] = await Promise.all([listGeofences(), listVehicleOptions()]);
  return (
    <GeofencesScreen
      geofences={geofences}
      vehicles={vehicles}
      canEdit={can(actor.role, "geofences:write")}
    />
  );
}
