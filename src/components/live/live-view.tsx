"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { BaseMap } from "@/components/map/base-map";
import { GeofenceLayer } from "@/components/map/geofence-layer";
import { VehicleLayer } from "@/components/map/vehicle-layer";
import type { GeofenceView } from "@/modules/geofences/domain";
import { FleetCamera } from "./fleet-camera";
import { FleetPanel } from "./fleet-panel";

export function LiveView({ geofences }: { geofences: GeofenceView[] }) {
  const selectedId = useSearchParams().get("vehiculo");
  const [following, setFollowing] = useState(false);

  function select(vehicleId: string | null) {
    setFollowing(false);
    // The selection lives in the URL so it can be shared; no server round trip is needed.
    const url = vehicleId ? `?vehiculo=${encodeURIComponent(vehicleId)}` : window.location.pathname;
    window.history.replaceState(null, "", url);
  }

  return (
    <div className="relative flex h-full">
      <h1 className="sr-only">Flota en vivo</h1>
      <FleetPanel
        selectedId={selectedId}
        following={following}
        onSelect={select}
        onFollowChange={setFollowing}
      />
      <div className="min-w-0 flex-1 max-md:pb-16">
        <BaseMap label="Mapa de la flota" className="size-full">
          <GeofenceLayer geofences={geofences} />
          <VehicleLayer selectedId={selectedId} onSelect={select} />
          <FleetCamera
            selectedId={selectedId}
            following={following}
            onStopFollowing={() => setFollowing(false)}
          />
        </BaseMap>
      </div>
    </div>
  );
}
