"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import type { Map as MapLibreMap } from "maplibre-gl";
import { createContext, use, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import type { LngLat } from "@/modules/geofences/domain";

const STYLE_URL = "https://tiles.openfreemap.org/styles/positron";
// The library cannot find its own worker once bundled, so the bundler emits it as a file and we pass the URL.
const WORKER_URL = new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href;
const TEGUCIGALPA: LngLat = [-87.192, 14.085];

const SPANISH = {
  "NavigationControl.ZoomIn": "Acercar",
  "NavigationControl.ZoomOut": "Alejar",
  "AttributionControl.ToggleAttribution": "Mostrar los créditos del mapa",
};

const MapContext = createContext<MapLibreMap | null>(null);

/** The map, for components rendered inside `BaseMap`. Its style is already loaded. */
export function useMap(): MapLibreMap {
  const map = use(MapContext);
  if (!map) throw new Error("useMap must be used inside BaseMap");
  return map;
}

type BaseMapProps = {
  /** Names the map for screen readers. */
  label: string;
  /** Layers and controls; mounted once the style has loaded. */
  children?: React.ReactNode;
  className?: string;
};

export function BaseMap({ label, children, className }: BaseMapProps) {
  const container = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MapLibreMap | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let created: MapLibreMap | undefined;
    let cancelled = false;

    async function create() {
      const { AttributionControl, Map, NavigationControl, setWorkerUrl } =
        await import("maplibre-gl");
      if (cancelled || !container.current) return;
      setWorkerUrl(WORKER_URL);
      created = new Map({
        container: container.current,
        style: STYLE_URL,
        center: TEGUCIGALPA,
        zoom: 12,
        attributionControl: false,
        locale: SPANISH,
        dragRotate: false,
        pitchWithRotate: false,
      });
      created.touchZoomRotate.disableRotation();
      created.addControl(new AttributionControl({ compact: true }), "bottom-right");
      created.addControl(new NavigationControl({ showCompass: false }), "bottom-right");
      created.getCanvas().setAttribute("aria-label", label);
      created.once("load", () => {
        if (!cancelled) setMap(created!);
      });
    }

    create().catch(() => setFailed(true)); // no WebGL, or the map library could not load
    return () => {
      cancelled = true;
      setMap(null);
      created?.remove();
    };
  }, [label]);

  return (
    <div className={cn("relative isolate overflow-hidden bg-concrete-deep", className)}>
      <div ref={container} className="size-full" />
      {failed && (
        <p role="alert" className="absolute inset-0 grid place-items-center p-6 text-center">
          No se pudo mostrar el mapa. Revisa la conexión y que el navegador permita WebGL.
        </p>
      )}
      {map && <MapContext value={map}>{children}</MapContext>}
    </div>
  );
}
