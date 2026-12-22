"use client";

import type { ExpressionSpecification, MapLayerMouseEvent } from "maplibre-gl";
import { useEffect, useEffectEvent, useRef } from "react";
import { getNow, subscribeClock } from "@/components/live/clock";
import { useLiveStore } from "@/components/live/live-store";
import type { LngLat } from "@/modules/geofences/domain";
import { vehicleStatus } from "@/modules/tracking/types";
import { useMap } from "./base-map";
import { MAP_COLORS } from "./colors";
import { glideDuration, glidePosition, prefersReducedMotion, type Glide } from "./glide";
import { featureCollection, removeFromMap, setSourceData } from "./layers";
import { addVehicleImages } from "./vehicle-images";

const SOURCE = "vehicles";
const HALO = "vehicles-halo";
const OTHERS = "vehicles-others";
const SELECTED = "vehicles-selected";

const isSelected: ExpressionSpecification = ["==", ["get", "selected"], true];

type Track = { receivedAt: number; glide: Glide };

type VehicleLayerProps = { selectedId: string | null; onSelect: (vehicleId: string) => void };

/** The fleet on the map. It follows the store on its own, without rendering React on each report. */
export function VehicleLayer({ selectedId, onSelect }: VehicleLayerProps) {
  const map = useMap();
  const selected = useRef(selectedId);
  const redraw = useRef(() => {});
  const select = useEffectEvent(onSelect);

  useEffect(() => {
    const tracks = new Map<string, Track>();
    let frame = 0;

    function draw() {
      const { vehicleIds, vehicles } = useLiveStore.getState();
      const clock = performance.now();
      let moving = false;
      const features = vehicleIds.flatMap((id): GeoJSON.Feature[] => {
        const vehicle = vehicles[id]!;
        const track = tracks.get(id);
        if (!vehicle.state || !track) return [];
        const status = vehicleStatus(vehicle.state, getNow());
        moving ||= clock < track.glide.startedAt + track.glide.duration;
        return [
          {
            type: "Feature",
            geometry: { type: "Point", coordinates: glidePosition(track.glide, clock) },
            properties: {
              id,
              plate: vehicle.plate,
              status,
              heading: status === "MOVING" ? (vehicle.state.heading ?? 0) : 0,
              selected: id === selected.current,
            },
          },
        ];
      });
      setSourceData(map, SOURCE, featureCollection(features));
      cancelAnimationFrame(frame);
      if (moving) frame = requestAnimationFrame(draw);
    }

    function takeReports() {
      const { vehicleIds, vehicles } = useLiveStore.getState();
      const clock = performance.now();
      for (const id of vehicleIds) {
        const state = vehicles[id]!.state;
        if (!state) continue;
        const to: LngLat = [state.lng, state.lat];
        const track = tracks.get(id);
        if (track?.receivedAt === state.receivedAt) continue;
        const from = track ? glidePosition(track.glide, clock) : to;
        const duration =
          track && !prefersReducedMotion()
            ? glideDuration(from, to, state.receivedAt - track.receivedAt)
            : 0;
        tracks.set(id, {
          receivedAt: state.receivedAt,
          glide: { from, to, startedAt: clock, duration },
        });
      }
      draw();
    }

    const onClick = (event: MapLayerMouseEvent) => {
      const id = event.features?.[0]?.properties.id as string | undefined;
      if (id) select(id);
    };
    const setCursor = (cursor: string) => () => {
      map.getCanvas().style.cursor = cursor;
    };
    const pointer = setCursor("pointer");
    const normal = setCursor("");

    addVehicleImages(map);
    map.addSource(SOURCE, { type: "geojson", data: featureCollection([]) });
    map.addLayer({
      id: HALO,
      type: "circle",
      source: SOURCE,
      filter: isSelected,
      paint: {
        "circle-radius": 19,
        "circle-color": MAP_COLORS.plateTint,
        "circle-opacity": 0.85,
        "circle-stroke-color": MAP_COLORS.plate,
        "circle-stroke-width": 2.5,
      },
    });
    for (const id of [OTHERS, SELECTED]) {
      const emphasised = id === SELECTED;
      map.addLayer({
        id,
        type: "symbol",
        source: SOURCE,
        filter: emphasised ? isSelected : ["!", isSelected],
        layout: {
          "icon-image": ["concat", "vehicle-", ["get", "status"]],
          "icon-rotate": ["get", "heading"],
          "icon-rotation-alignment": "map",
          "icon-allow-overlap": true,
          "text-field": ["get", "plate"],
          "text-font": ["Noto Sans Bold"],
          "text-size": emphasised ? 14 : 12,
          "text-anchor": "top",
          "text-offset": [0, emphasised ? 1.5 : 1.15],
          "text-optional": true,
          "text-allow-overlap": emphasised,
        },
        paint: {
          "text-color": emphasised ? MAP_COLORS.plate : MAP_COLORS.asphalt,
          "text-halo-color": MAP_COLORS.sign,
          "text-halo-width": 2,
        },
      });
      map.on("click", id, onClick);
      map.on("mouseenter", id, pointer);
      map.on("mouseleave", id, normal);
    }

    redraw.current = draw;
    takeReports();
    const unsubscribeStore = useLiveStore.subscribe((store, previous) => {
      if (store.vehicles !== previous.vehicles) takeReports();
    });
    // Losing the signal is a matter of time passing, with no message from the server.
    const unsubscribeClock = subscribeClock(draw);

    return () => {
      unsubscribeStore();
      unsubscribeClock();
      cancelAnimationFrame(frame);
      redraw.current = () => {};
      for (const id of [OTHERS, SELECTED]) {
        map.off("click", id, onClick);
        map.off("mouseenter", id, pointer);
        map.off("mouseleave", id, normal);
      }
      removeFromMap(map, [HALO, OTHERS, SELECTED], SOURCE);
    };
  }, [map]);

  useEffect(() => {
    selected.current = selectedId;
    redraw.current();
  }, [selectedId]);

  return null;
}
