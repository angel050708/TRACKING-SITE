"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { BaseMap } from "@/components/map/base-map";
import { GeofenceLayer } from "@/components/map/geofence-layer";
import { Button } from "@/components/ui/button";
import type { GeofenceArea, GeofenceView, LngLat } from "@/modules/geofences/domain";
import { DrawLayer } from "./draw-layer";
import { draftFrom, GeofenceForm, type Draft, type VehicleOption } from "./geofence-form";
import { GeofenceList } from "./geofence-list";
import { FocusArea, PlaceAtCentre } from "./map-tools";

export function GeofencesScreen({
  geofences,
  vehicles,
  canEdit,
}: {
  geofences: GeofenceView[];
  vehicles: VehicleOption[];
  canEdit: boolean;
}) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [focus, setFocus] = useState(() => geofences.map((geofence) => geofence.area));

  const change = (changes: Partial<Draft>) =>
    setDraft((current) => current && { ...current, ...changes });

  function edit(geofence: GeofenceView) {
    setDraft(draftFrom(geofence));
    setFocus([geofence.area]);
  }

  function drawn(area: GeofenceArea) {
    change(area.shape === "CIRCLE" ? { area, radiusText: String(area.radiusM) } : { area });
  }

  function place(center: LngLat) {
    const radiusM = Number(draft?.radiusText) || 200;
    change({ area: { shape: "CIRCLE", center, radiusM } });
  }

  return (
    <div className="flex h-full flex-col lg:flex-row">
      <BaseMap
        label="Mapa de geocercas"
        className="h-[55dvh] shrink-0 lg:order-last lg:h-full lg:flex-1"
      >
        {/* The one being edited is drawn by the editing tool instead. */}
        <GeofenceLayer geofences={geofences.filter((g) => g.id !== draft?.id)} />
        <FocusArea focus={focus} />
        {draft && (
          <DrawLayer key={draft.shape} shape={draft.shape} area={draft.area} onChange={drawn} />
        )}
        {draft?.shape === "CIRCLE" && !draft.area && <PlaceAtCentre onPlace={place} />}
      </BaseMap>
      <section className="border-line bg-sign px-4 py-5 lg:w-96 lg:shrink-0 lg:overflow-y-auto lg:border-r">
        <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-condensed text-[2.125rem] leading-none font-semibold">Geocercas</h1>
          {canEdit && !draft && (
            <Button variant="primary" onClick={() => setDraft(draftFrom())}>
              <Plus className="size-4" aria-hidden />
              Nueva geocerca
            </Button>
          )}
        </header>
        {draft ? (
          <GeofenceForm
            key={draft.id ?? "new"}
            draft={draft}
            vehicles={vehicles}
            onChange={change}
            onClose={() => setDraft(null)}
          />
        ) : (
          <GeofenceList
            geofences={geofences}
            vehicles={vehicles}
            canEdit={canEdit}
            onShow={(geofence) => setFocus([geofence.area])}
            onEdit={edit}
          />
        )}
      </section>
    </div>
  );
}
