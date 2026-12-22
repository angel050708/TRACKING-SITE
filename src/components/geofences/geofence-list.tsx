"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState, Notice } from "@/components/ui/page";
import { deleteGeofenceAction, setGeofenceActiveAction } from "@/modules/geofences/actions";
import { formatNotices, formatSize, type GeofenceView } from "@/modules/geofences/domain";
import type { VehicleOption } from "./geofence-form";

function describeVehicles(ids: string[], vehicles: VehicleOption[]): string {
  if (ids.length === 0) return "Toda la flota";
  const plates = vehicles.filter((v) => ids.includes(v.id)).map((v) => v.plate);
  const shown = plates.slice(0, 3);
  // Archived vehicles are not in the options, so they only show up in the count.
  const others = ids.length - shown.length;
  if (shown.length === 0) return `${others} vehículos archivados`;
  return others > 0 ? `${shown.join(", ")} y ${others} más` : shown.join(", ");
}

type ItemProps = {
  geofence: GeofenceView;
  vehicles: VehicleOption[];
  canEdit: boolean;
  onShow: (geofence: GeofenceView) => void;
  onEdit: (geofence: GeofenceView) => void;
};

function GeofenceItem({ geofence, vehicles, canEdit, onShow, onEdit }: ItemProps) {
  const { id, name, active } = geofence;
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string>();

  const run = (action: typeof deleteGeofenceAction, input: unknown) =>
    startTransition(async () => {
      const result = await action(input);
      setError(result.ok ? undefined : result.error);
    });

  return (
    <li className="border-b border-line py-3 last:border-b-0">
      <div className="flex items-start justify-between gap-3">
        <button type="button" onClick={() => onShow(geofence)} className="min-w-0 text-left">
          <span className="block font-semibold break-words text-plate">{name}</span>
          <span className="block text-sm text-ink-muted">{formatSize(geofence.area)}</span>
          <span className="block text-sm text-ink-muted">
            {describeVehicles(geofence.vehicleIds, vehicles)}
          </span>
          <span className="block text-sm text-ink-muted">{formatNotices(geofence)}</span>
        </button>
        {canEdit ? (
          <label className="flex min-h-10 shrink-0 items-center gap-2 text-sm font-semibold">
            <input
              type="checkbox"
              role="switch"
              className="size-4.5 accent-plate"
              checked={active}
              disabled={pending}
              aria-label={`Geocerca ${name} activa`}
              onChange={() => run(setGeofenceActiveAction, { id, active: !active })}
            />
            {active ? "Activa" : "Inactiva"}
          </label>
        ) : (
          !active && <span className="shrink-0 text-sm font-semibold">Inactiva</span>
        )}
      </div>
      {canEdit && (
        <div className="mt-2 flex gap-2">
          <Button size="sm" onClick={() => onEdit(geofence)} aria-label={`Editar ${name}`}>
            Editar
          </Button>
          <Button
            size="sm"
            variant="quiet"
            onClick={() => setConfirming(true)}
            aria-label={`Borrar ${name}`}
          >
            Borrar
          </Button>
        </div>
      )}
      {error && <Notice tone="error">{error}</Notice>}
      <Dialog
        open={confirming}
        onOpenChange={setConfirming}
        title={`¿Borrar ${name}?`}
        description="La geocerca dejará de generar avisos. Las alertas pasadas se conservan."
      >
        <div className="flex justify-end gap-2">
          <Button onClick={() => setConfirming(false)}>Cancelar</Button>
          <Button
            variant="danger"
            pending={pending}
            onClick={() => run(deleteGeofenceAction, { id })}
          >
            Borrar geocerca
          </Button>
        </div>
      </Dialog>
    </li>
  );
}

export function GeofenceList({
  geofences,
  ...props
}: Omit<ItemProps, "geofence"> & { geofences: GeofenceView[] }) {
  if (geofences.length === 0) {
    return (
      <EmptyState title="Aún no hay geocercas">
        {props.canEdit
          ? "Pulsa Nueva geocerca y dibuja en el mapa la zona que quieres vigilar, como un plantel o la bodega de un cliente."
          : "Cuando alguien dibuje una zona en el mapa aparecerá aquí."}
      </EmptyState>
    );
  }
  return (
    <ul aria-label="Geocercas">
      {geofences.map((geofence) => (
        <GeofenceItem key={geofence.id} geofence={geofence} {...props} />
      ))}
    </ul>
  );
}
