"use client";

import { useEffect, useRef, useState } from "react";
import type { GeoJSONStoreFeatures, TerraDraw } from "terra-draw";
import { useMap } from "@/components/map/base-map";
import { MAP_COLORS } from "@/components/map/colors";
import { areaRing } from "@/components/map/geojson";
import { fitCircle, roundPoint, type GeofenceArea, type LngLat } from "@/modules/geofences/domain";

// The drawing library types colours as hex strings.
const PLATE = MAP_COLORS.plate as `#${string}`;
const SIGN = MAP_COLORS.sign as `#${string}`;

type Shape = GeofenceArea["shape"];
const MODES = { CIRCLE: "circle", POLYGON: "polygon" } as const;

async function createDraw(map: ReturnType<typeof useMap>): Promise<TerraDraw> {
  const [terra, { TerraDrawMapLibreGLAdapter }] = await Promise.all([
    import("terra-draw"),
    import("terra-draw-maplibre-gl-adapter"),
  ]);
  const styles = { fillColor: PLATE, outlineColor: PLATE, fillOpacity: 0.18, outlineWidth: 3 };
  return new terra.TerraDraw({
    adapter: new TerraDrawMapLibreGLAdapter({ map }),
    modes: [
      new terra.TerraDrawCircleMode({ styles }),
      new terra.TerraDrawPolygonMode({ styles }),
      new terra.TerraDrawSelectMode({
        // Deleting or deselecting would leave the form with a shape that cannot be edited.
        keyEvents: null,
        allowManualDeselection: false,
        styles: {
          selectedPolygonColor: PLATE,
          selectedPolygonOutlineColor: PLATE,
          selectedPolygonFillOpacity: 0.18,
          selectionPointColor: SIGN,
          selectionPointOutlineColor: PLATE,
        },
        flags: {
          circle: {
            feature: { draggable: true, coordinates: { resizable: "center-fixed" } },
          },
          polygon: {
            feature: {
              draggable: true,
              selfIntersectable: true, // the form explains the problem instead
              coordinates: { draggable: true, midpoints: true, deletable: true },
            },
          },
        },
      }),
    ],
  });
}

/** Replaces what is drawn with `area`, ready to edit; with no area, waits for a new drawing. */
function show(draw: TerraDraw, shape: Shape, area: GeofenceArea | null): void {
  draw.setMode("static"); // ends the current selection before its feature disappears
  draw.clear();
  if (!area) {
    draw.setMode(MODES[shape]);
    return;
  }
  const ring = areaRing(area);
  const [added] = draw.addFeatures([
    {
      type: "Feature",
      geometry: { type: "Polygon", coordinates: [ring.map(roundPoint)] },
      properties: { mode: MODES[area.shape] },
    } as GeoJSONStoreFeatures,
  ]);
  draw.setMode("select");
  // A radius still being typed can be too small or too large to draw.
  if (added?.valid && added.id !== undefined) draw.selectFeature(added.id);
}

/** The area after the user drew or edited `feature`. */
function readArea(
  feature: GeoJSONStoreFeatures,
  action: string,
  previous: GeofenceArea | null,
): GeofenceArea | null {
  if (feature.geometry.type !== "Polygon") return null;
  const closed = feature.geometry.coordinates[0] as LngLat[];
  if (feature.properties.mode === "polygon") {
    return { shape: "POLYGON", ring: closed.slice(0, -1).map(roundPoint) };
  }
  const fitted = fitCircle(closed);
  // Moving a circle must not change its radius; centre and radius are the source of truth.
  const keepRadius = action === "dragFeature" && previous?.shape === "CIRCLE";
  return { shape: "CIRCLE", ...fitted, radiusM: keepRadius ? previous.radiusM : fitted.radiusM };
}

type DrawLayerProps = {
  shape: Shape;
  area: GeofenceArea | null;
  onChange: (area: GeofenceArea) => void;
};

/** Terra Draw on top of the map. Give it `key={shape}` so changing shape starts clean. */
export function DrawLayer({ shape, area, onChange }: DrawLayerProps) {
  const map = useMap();
  const [draw, setDraw] = useState<TerraDraw | null>(null);
  const [failed, setFailed] = useState(false);
  /** The area the drawing already holds, so our own edits are not drawn again. */
  const drawn = useRef<GeofenceArea | null | undefined>(undefined);
  const notify = useRef(onChange);

  useEffect(() => {
    notify.current = onChange;
  });

  useEffect(() => {
    let created: TerraDraw | undefined;
    let cancelled = false;
    createDraw(map)
      .then((instance) => {
        if (cancelled) return;
        instance.start();
        created = instance;
        instance.on("finish", (id, { action }) => {
          const feature = instance.getSnapshotFeature(id);
          const next = feature && readArea(feature, action, drawn.current ?? null);
          if (!next) return;
          drawn.current = next;
          notify.current(next);
          // Switching mode inside the event would interrupt the mode that is finishing.
          if (action === "draw") {
            queueMicrotask(() => {
              if (cancelled) return;
              instance.setMode("select");
              instance.selectFeature(id);
            });
          }
        });
        drawn.current = undefined;
        setDraw(instance);
      })
      .catch(() => setFailed(true));
    return () => {
      cancelled = true;
      setDraw(null);
      try {
        created?.stop();
      } catch {
        // On leaving the page the map is removed first, taking the drawing layers with it.
      }
    };
  }, [map]);

  useEffect(() => {
    if (!draw || drawn.current === area) return;
    show(draw, shape, area);
    drawn.current = area;
  }, [draw, shape, area]);

  if (!failed) return null;
  return (
    <p role="alert" className="absolute inset-x-3 top-3 rounded-md bg-stop-tint p-3 text-stop-deep">
      No se pudo cargar la herramienta de dibujo. Recarga la página.
    </p>
  );
}
