"use client";

import { useEffect } from "react";
import type { GeofenceView } from "@/modules/geofences/domain";
import { useMap } from "./base-map";
import { MAP_COLORS } from "./colors";
import { areaRing, boundsOf } from "./geojson";
import { featureCollection, removeFromMap, setSourceData } from "./layers";

const SOURCE = "geofences";
const LAYERS = ["geofences-fill", "geofences-line", "geofences-name"];

/** The shape, plus one point for its name: a label on the polygon itself repeats in every map tile. */
function toFeatures({ name, area }: GeofenceView): GeoJSON.Feature[] {
  const ring = areaRing(area);
  const [[west, south], [east, north]] = boundsOf(ring)!;
  const middle = [(west + east) / 2, (south + north) / 2];
  return [
    { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [ring] } },
    { type: "Feature", properties: { name }, geometry: { type: "Point", coordinates: middle } },
  ];
}

/** Geofences drawn quietly. Render it before the layers that must stay on top. */
export function GeofenceLayer({ geofences }: { geofences: GeofenceView[] }) {
  const map = useMap();

  useEffect(() => {
    map.addSource(SOURCE, { type: "geojson", data: featureCollection([]) });
    map.addLayer({
      id: "geofences-fill",
      type: "fill",
      source: SOURCE,
      paint: { "fill-color": MAP_COLORS.plate, "fill-opacity": 0.07 },
    });
    map.addLayer({
      id: "geofences-line",
      type: "line",
      source: SOURCE,
      paint: { "line-color": MAP_COLORS.plate, "line-width": 1.5 },
    });
    map.addLayer({
      id: "geofences-name",
      type: "symbol",
      source: SOURCE,
      layout: {
        "text-field": ["get", "name"],
        "text-font": ["Noto Sans Regular"],
        "text-size": 12,
      },
      paint: {
        "text-color": MAP_COLORS.plateDeep,
        "text-halo-color": MAP_COLORS.sign,
        "text-halo-width": 1.5,
      },
    });
    return () => removeFromMap(map, LAYERS, SOURCE);
  }, [map]);

  useEffect(() => {
    setSourceData(map, SOURCE, featureCollection(geofences.flatMap(toFeatures)));
  }, [map, geofences]);

  return null;
}
