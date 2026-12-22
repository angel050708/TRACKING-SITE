import type { Metadata } from "next";
import { LiveView } from "@/components/live/live-view";
import { listGeofences } from "@/modules/geofences/queries";
import { requirePermission } from "@/modules/identity/session";

export const metadata: Metadata = { title: "En vivo" };

export default async function LivePage() {
  await requirePermission("fleet:read");
  const geofences = await listGeofences({ onlyActive: true });
  return <LiveView geofences={geofences} />;
}
