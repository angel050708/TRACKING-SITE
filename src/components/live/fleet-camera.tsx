"use client";

import { Maximize } from "lucide-react";
import type { Map as MapLibreMap } from "maplibre-gl";
import { useEffect, useEffectEvent, useRef } from "react";
import { useMap } from "@/components/map/base-map";
import { boundsOf } from "@/components/map/geojson";
import { glideDuration } from "@/components/map/glide";
import { Button } from "@/components/ui/button";
import type { LngLat } from "@/modules/geofences/domain";
import { useLiveStore } from "./live-store";

const CLOSE_ZOOM = 15;

/** On phones the detail sheet covers the lower half, so the target sits higher. */
const offsetForSheet = (map: MapLibreMap): [number, number] =>
  window.matchMedia("(max-width: 767px)").matches
    ? [0, -map.getContainer().clientHeight * 0.22]
    : [0, 0];

function fitFleet(map: MapLibreMap) {
  const { vehicles } = useLiveStore.getState();
  const points = Object.values(vehicles).flatMap(({ state }): LngLat[] =>
    state ? [[state.lng, state.lat]] : [],
  );
  const bounds = boundsOf(points);
  if (bounds) map.fitBounds(bounds, { padding: 64, maxZoom: CLOSE_ZOOM });
}

type FleetCameraProps = {
  selectedId: string | null;
  following: boolean;
  onStopFollowing: () => void;
};

export function FleetCamera({ selectedId, following, onStopFollowing }: FleetCameraProps) {
  const map = useMap();
  const fitted = useRef(false);
  const hasPositions = useLiveStore((store) =>
    store.vehicleIds.some((id) => store.vehicles[id]?.state),
  );
  const stopFollowing = useEffectEvent(onStopFollowing);

  // The first fit and the flight to a selection; a shared link opens on its vehicle.
  useEffect(() => {
    if (!hasPositions) return;
    const state = selectedId ? useLiveStore.getState().vehicles[selectedId]?.state : null;
    if (state) {
      const zoom = Math.max(map.getZoom(), CLOSE_ZOOM);
      map.flyTo({ center: [state.lng, state.lat], zoom, offset: offsetForSheet(map) });
    } else if (!fitted.current) {
      fitFleet(map);
    }
    fitted.current = true;
  }, [map, selectedId, hasPositions]);

  useEffect(() => {
    if (!following || !selectedId) return;
    const center = (duration: number) => {
      const state = useLiveStore.getState().vehicles[selectedId]?.state;
      if (!state) return;
      map.easeTo({
        center: [state.lng, state.lat],
        offset: offsetForSheet(map),
        duration,
        easing: (t) => t,
      });
    };
    center(500);
    return useLiveStore.subscribe((store, previous) => {
      const next = store.vehicles[selectedId]?.state;
      const last = previous.vehicles[selectedId]?.state;
      if (!next || !last || next.receivedAt === last.receivedAt) return;
      // Same duration as the marker's glide, so the two travel together.
      center(
        glideDuration(
          [last.lng, last.lat],
          [next.lng, next.lat],
          next.receivedAt - last.receivedAt,
        ),
      );
    });
  }, [map, selectedId, following]);

  useEffect(() => {
    const onDrag = () => stopFollowing();
    map.on("dragstart", onDrag);
    return () => {
      map.off("dragstart", onDrag);
    };
  }, [map]);

  return (
    <Button
      className="absolute top-3 left-3 z-10 max-md:min-h-11"
      disabled={!hasPositions}
      onClick={() => {
        onStopFollowing();
        fitFleet(map);
      }}
    >
      <Maximize className="size-4" aria-hidden />
      Ver toda la flota
    </Button>
  );
}
