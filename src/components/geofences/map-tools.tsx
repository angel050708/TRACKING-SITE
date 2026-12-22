"use client";

import { useEffect } from "react";
import { useMap } from "@/components/map/base-map";
import { areaRing, boundsOf } from "@/components/map/geojson";
import { Button } from "@/components/ui/button";
import { roundPoint, type GeofenceArea, type LngLat } from "@/modules/geofences/domain";

/** Frames the given areas each time `focus` changes identity. */
export function FocusArea({ focus }: { focus: GeofenceArea[] }) {
  const map = useMap();
  useEffect(() => {
    const bounds = boundsOf(focus.flatMap(areaRing));
    if (bounds) map.fitBounds(bounds, { padding: 48, maxZoom: 16 });
  }, [map, focus]);
  return null;
}

/** Places a circle without a mouse: move the map with the arrow keys, then press the button. */
export function PlaceAtCentre({ onPlace }: { onPlace: (center: LngLat) => void }) {
  const map = useMap();
  return (
    <Button
      size="sm"
      className="absolute bottom-9 left-3 shadow-sm"
      onClick={() => {
        const { lng, lat } = map.getCenter();
        onPlace(roundPoint([lng, lat]));
      }}
    >
      Poner el círculo en el centro del mapa
    </Button>
  );
}
