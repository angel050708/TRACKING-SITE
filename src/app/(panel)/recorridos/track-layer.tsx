"use client";

import { useEffect } from "react";
import { useMap } from "@/components/map/base-map";
import { MAP_COLORS } from "@/components/map/colors";
import { featureCollection, removeFromMap, setSourceData } from "@/components/map/layers";
import { addVehicleImages } from "@/components/map/vehicle-images";
import type { LngLat } from "@/modules/geofences/domain";
import type { DayHistory } from "@/modules/tracking/types";
import { trackRuns, tripPoints, type PlayedPosition } from "./playback";

const TRACK = "track";
const MARKS = "track-marks";
const CURSOR = "track-cursor";

const pointFeature = (
  coordinates: LngLat,
  properties: GeoJSON.GeoJsonProperties,
): GeoJSON.Feature => ({
  type: "Feature",
  geometry: { type: "Point", coordinates },
  properties,
});

function trackFeatures({ points, vehicle }: DayHistory): GeoJSON.Feature[] {
  return trackRuns(points, vehicle.speedLimitKmh).map(({ over, coordinates }) => ({
    type: "Feature",
    geometry: { type: "LineString", coordinates },
    properties: { over },
  }));
}

/** Where each trip starts and ends, and where alerts happened. */
function markFeatures({ points, trips, alerts }: DayHistory): GeoJSON.Feature[] {
  const ends = trips.flatMap((trip) => {
    const driven = tripPoints(points, trip);
    const first = driven[0];
    const last = trip.endedAt === null ? undefined : driven.at(-1);
    return [
      first && pointFeature([first.lng, first.lat], { kind: "start", label: "Inicio" }),
      last && pointFeature([last.lng, last.lat], { kind: "end", label: "Fin" }),
    ].filter((feature) => feature !== undefined);
  });
  return [
    ...ends,
    ...alerts.map(({ lng, lat }) => pointFeature([lng, lat], { kind: "alert", label: "!" })),
  ];
}

type TrackLayerProps = {
  history: DayHistory;
  position: PlayedPosition | null;
  /** The map frames these bounds whenever they change. */
  focus: [LngLat, LngLat] | null;
};

export function TrackLayer({ history, position, focus }: TrackLayerProps) {
  const map = useMap();

  useEffect(() => {
    addVehicleImages(map);
    map.addSource(TRACK, { type: "geojson", data: featureCollection(trackFeatures(history)) });
    map.addLayer({
      id: "track-road",
      type: "line",
      source: TRACK,
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": ["case", ["get", "over"], MAP_COLORS.stop, MAP_COLORS.asphalt],
        "line-width": 8,
      },
    });
    map.addLayer({
      id: "track-lane",
      type: "line",
      source: TRACK,
      paint: { "line-color": MAP_COLORS.paint, "line-width": 1.5, "line-dasharray": [4, 4] },
    });

    map.addSource(MARKS, { type: "geojson", data: featureCollection(markFeatures(history)) });
    map.addLayer({
      id: "track-marks-dot",
      type: "circle",
      source: MARKS,
      paint: {
        "circle-radius": 7,
        "circle-color": [
          "match",
          ["get", "kind"],
          "start",
          MAP_COLORS.go,
          "alert",
          MAP_COLORS.stop,
          MAP_COLORS.asphalt,
        ],
        "circle-stroke-color": MAP_COLORS.sign,
        "circle-stroke-width": 2,
      },
    });
    map.addLayer({
      id: "track-marks-label",
      type: "symbol",
      source: MARKS,
      layout: {
        "text-field": ["get", "label"],
        "text-font": ["Noto Sans Bold"],
        "text-size": 11,
        "text-anchor": ["case", ["==", ["get", "kind"], "alert"], "center", "bottom"],
        "text-offset": [
          "case",
          ["==", ["get", "kind"], "alert"],
          ["literal", [0, 0]],
          ["literal", [0, -0.9]],
        ],
      },
      paint: {
        "text-color": [
          "case",
          ["==", ["get", "kind"], "alert"],
          MAP_COLORS.sign,
          MAP_COLORS.asphalt,
        ],
        "text-halo-color": [
          "case",
          ["==", ["get", "kind"], "alert"],
          MAP_COLORS.stop,
          MAP_COLORS.sign,
        ],
        "text-halo-width": 1.5,
      },
    });

    map.addSource(CURSOR, { type: "geojson", data: featureCollection([]) });
    map.addLayer({
      id: "track-cursor",
      type: "symbol",
      source: CURSOR,
      layout: {
        "icon-image": ["concat", "vehicle-", ["get", "status"]],
        "icon-rotate": ["get", "heading"],
        "icon-rotation-alignment": "map",
        "icon-allow-overlap": true,
        "icon-ignore-placement": true,
      },
    });

    return () => {
      removeFromMap(map, ["track-road", "track-lane"], TRACK);
      removeFromMap(map, ["track-marks-dot", "track-marks-label"], MARKS);
      removeFromMap(map, ["track-cursor"], CURSOR);
    };
  }, [map, history]);

  useEffect(() => {
    if (focus) map.fitBounds(focus, { padding: 56, maxZoom: 16 });
  }, [map, focus]);

  useEffect(() => {
    if (!position) return setSourceData(map, CURSOR, featureCollection([]));
    const at: LngLat = [position.lng, position.lat];
    const status = position.moving ? "MOVING" : "STOPPED";
    const heading = position.moving ? (position.heading ?? 0) : 0;
    setSourceData(map, CURSOR, featureCollection([pointFeature(at, { status, heading })]));
    if (!map.isMoving() && !map.getBounds().contains(at)) map.panTo(at);
  }, [map, history, position]);

  return null;
}
