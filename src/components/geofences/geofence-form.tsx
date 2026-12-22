"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { CheckboxField, TextField } from "@/components/ui/field";
import { Notice } from "@/components/ui/page";
import { saveGeofenceAction } from "@/modules/geofences/actions";
import {
  areaProblem,
  formatSize,
  GEOFENCE_LIMITS,
  type GeofenceArea,
  type GeofenceView,
} from "@/modules/geofences/domain";

export type VehicleOption = { id: string; name: string; plate: string };

export type Draft = {
  id?: string;
  name: string;
  shape: GeofenceArea["shape"];
  area: GeofenceArea | null;
  radiusText: string;
  onEnter: boolean;
  onExit: boolean;
  wholeFleet: boolean;
  vehicleIds: string[];
};

const DEFAULT_RADIUS_M = 200;

export function draftFrom(geofence?: GeofenceView): Draft {
  const area = geofence?.area ?? null;
  return {
    id: geofence?.id,
    name: geofence?.name ?? "",
    shape: area?.shape ?? "CIRCLE",
    area,
    radiusText: String(area?.shape === "CIRCLE" ? area.radiusM : DEFAULT_RADIUS_M),
    onEnter: geofence?.onEnter ?? true,
    onExit: geofence?.onExit ?? true,
    wholeFleet: !geofence || geofence.vehicleIds.length === 0,
    vehicleIds: geofence?.vehicleIds ?? [],
  };
}

type FormProps = {
  draft: Draft;
  vehicles: VehicleOption[];
  onChange: (changes: Partial<Draft>) => void;
  onClose: () => void;
};

function ShapeFields({ draft, onChange }: Pick<FormProps, "draft" | "onChange">) {
  const { shape, area, radiusText } = draft;
  const problem = area && areaProblem(area);

  function changeRadius(text: string) {
    const radiusM = Number(text);
    const resized = area?.shape === "CIRCLE" && radiusM > 0 ? { ...area, radiusM } : area;
    onChange({ radiusText: text, area: resized });
  }

  return (
    <fieldset className="grid gap-3">
      <legend className="mb-1.5 font-semibold">Forma</legend>
      <div className="flex gap-5">
        {(["CIRCLE", "POLYGON"] as const).map((option) => (
          <label key={option} className="flex min-h-10 items-center gap-2">
            <input
              type="radio"
              name="shape"
              className="size-4.5 accent-plate"
              checked={shape === option}
              onChange={() => onChange({ shape: option, area: null })}
            />
            {option === "CIRCLE" ? "Círculo" : "Polígono"}
          </label>
        ))}
      </div>
      <p className="text-sm text-ink-muted">
        {shape === "CIRCLE"
          ? "Haz clic en el centro, mueve el puntero y haz clic otra vez. Después puedes arrastrarlo o cambiar su tamaño desde el borde."
          : "Haz clic en cada esquina y vuelve a la primera para cerrar. Después puedes arrastrar las esquinas."}
      </p>
      {shape === "CIRCLE" && (
        <TextField
          label="Radio en metros"
          type="number"
          inputMode="numeric"
          min={GEOFENCE_LIMITS.minRadiusM}
          max={GEOFENCE_LIMITS.maxRadiusM}
          value={radiusText}
          onChange={(event) => changeRadius(event.target.value)}
        />
      )}
      <p role="status" className={problem ? "text-stop" : "font-medium"}>
        {problem ?? (area ? formatSize(area) : "Aún no has dibujado el área en el mapa.")}
      </p>
      {area && (
        <Button size="sm" className="justify-self-start" onClick={() => onChange({ area: null })}>
          Dibujar de nuevo
        </Button>
      )}
    </fieldset>
  );
}

function VehicleFields({
  draft,
  vehicles,
  onChange,
  error,
}: Pick<FormProps, "draft" | "vehicles" | "onChange"> & { error?: string }) {
  function toggle(id: string, checked: boolean) {
    const rest = draft.vehicleIds.filter((other) => other !== id);
    onChange({ vehicleIds: checked ? [...rest, id] : rest });
  }
  return (
    <fieldset>
      <legend className="mb-1.5 font-semibold">Vehículos</legend>
      <CheckboxField
        label="Toda la flota"
        checked={draft.wholeFleet}
        onChange={(event) => onChange({ wholeFleet: event.target.checked })}
      />
      {!draft.wholeFleet && (
        <div className="max-h-56 overflow-y-auto rounded-md border border-line-strong px-3">
          {vehicles.map((vehicle) => (
            <CheckboxField
              key={vehicle.id}
              label={`${vehicle.plate}, ${vehicle.name}`}
              checked={draft.vehicleIds.includes(vehicle.id)}
              onChange={(event) => toggle(vehicle.id, event.target.checked)}
            />
          ))}
          {vehicles.length === 0 && <p className="py-2">No hay vehículos registrados.</p>}
        </div>
      )}
      {error && <p className="mt-1.5 text-sm text-stop">{error}</p>}
    </fieldset>
  );
}

export function GeofenceForm({ draft, vehicles, onChange, onClose }: FormProps) {
  const [pending, startTransition] = useTransition();
  const [failure, setFailure] = useState<{ error: string; fields?: Record<string, string> }>();

  function save(event: React.FormEvent) {
    event.preventDefault();
    if (!draft.area) {
      setFailure({ error: "Dibuja el área en el mapa antes de guardar." });
      return;
    }
    const { id, name, area, onEnter, onExit, wholeFleet, vehicleIds } = draft;
    startTransition(async () => {
      const result = await saveGeofenceAction({
        id,
        name,
        area,
        onEnter,
        onExit,
        wholeFleet,
        vehicleIds,
      });
      if (result.ok) onClose();
      else setFailure({ error: result.error, fields: result.fieldErrors });
    });
  }

  return (
    <form onSubmit={save} noValidate className="grid gap-5">
      <h2 className="text-lg font-semibold">{draft.id ? "Editar geocerca" : "Nueva geocerca"}</h2>
      <TextField
        label="Nombre"
        value={draft.name}
        maxLength={GEOFENCE_LIMITS.nameMax}
        autoFocus
        error={failure?.fields?.name}
        onChange={(event) => onChange({ name: event.target.value })}
      />
      <ShapeFields draft={draft} onChange={onChange} />
      <fieldset>
        <legend className="mb-1.5 font-semibold">Avisos</legend>
        <CheckboxField
          label="Avisar al entrar"
          checked={draft.onEnter}
          onChange={(event) => onChange({ onEnter: event.target.checked })}
        />
        <CheckboxField
          label="Avisar al salir"
          checked={draft.onExit}
          onChange={(event) => onChange({ onExit: event.target.checked })}
        />
      </fieldset>
      <VehicleFields
        draft={draft}
        vehicles={vehicles}
        onChange={onChange}
        error={failure?.fields?.vehicleIds}
      />
      {failure && <Notice tone="error">{failure.fields?.area ?? failure.error}</Notice>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="primary" pending={pending}>
          Guardar geocerca
        </Button>
        <Button onClick={onClose}>Cancelar</Button>
      </div>
    </form>
  );
}
