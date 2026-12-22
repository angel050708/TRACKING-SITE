"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { SelectField, TextField } from "@/components/ui/field";
import { EmptyState, Notice } from "@/components/ui/page";
import { Plate } from "@/components/ui/plate";
import { Table, Td, Th } from "@/components/ui/table";
import {
  archiveVehicle,
  createVehicle,
  restoreVehicle,
  updateVehicle,
} from "@/modules/fleet/actions";
import {
  DEVICE_STATUS_LABELS,
  deviceStatus,
  SPEED_LIMIT,
  VEHICLE_KIND_LABELS,
  VEHICLE_KINDS,
} from "@/modules/fleet/domain";
import type { DriverRow, VehicleRow } from "@/modules/fleet/queries";
import { ConfirmDialog } from "./confirm-dialog";
import { FormFooter } from "./form-footer";
import { useActionForm } from "./use-action-form";

function VehicleForm({
  vehicle,
  drivers,
  onDone,
}: {
  vehicle?: VehicleRow;
  drivers: DriverRow[];
  onDone: () => void;
}) {
  const form = useActionForm((data) => {
    const input = Object.fromEntries(data);
    return vehicle ? updateVehicle(vehicle.id, input) : createVehicle(input);
  }, onDone);
  // An inactive driver is offered only to the vehicle that already has them.
  const options = drivers.filter((driver) => driver.active || driver.id === vehicle?.driverId);

  return (
    <form onSubmit={form.onSubmit} className="grid gap-4">
      <TextField
        label="Nombre"
        name="name"
        defaultValue={vehicle?.name}
        hint="Cómo lo llaman en la empresa, por ejemplo: Reparto 3."
        error={form.fieldError("name")}
        required
      />
      <TextField
        label="Placa"
        name="plate"
        defaultValue={vehicle?.plate}
        autoCapitalize="characters"
        error={form.fieldError("plate")}
        required
      />
      <SelectField
        label="Tipo"
        name="kind"
        defaultValue={vehicle?.kind ?? "PICKUP"}
        error={form.fieldError("kind")}
      >
        {VEHICLE_KINDS.map((kind) => (
          <option key={kind} value={kind}>
            {VEHICLE_KIND_LABELS[kind]}
          </option>
        ))}
      </SelectField>
      <TextField
        label="Límite de velocidad (km/h)"
        name="speedLimitKmh"
        type="number"
        min={SPEED_LIMIT.min}
        max={SPEED_LIMIT.max}
        defaultValue={vehicle?.speedLimitKmh ?? SPEED_LIMIT.default}
        error={form.fieldError("speedLimitKmh")}
        required
      />
      <SelectField
        label="Conductor"
        name="driverId"
        defaultValue={vehicle?.driverId ?? ""}
        error={form.fieldError("driverId")}
      >
        <option value="">Sin conductor</option>
        {options.map((driver) => (
          <option key={driver.id} value={driver.id}>
            {driver.name}
          </option>
        ))}
      </SelectField>
      <FormFooter error={form.error} pending={form.pending} label="Guardar vehículo" />
    </form>
  );
}

export function VehicleList({
  vehicles,
  drivers,
  canEdit,
  now,
}: {
  vehicles: VehicleRow[];
  drivers: DriverRow[];
  canEdit: boolean;
  now: number;
}) {
  /** `null` is a new vehicle. */
  const [editing, setEditing] = useState<VehicleRow | null>();
  const [archiving, setArchiving] = useState<VehicleRow>();
  const [error, setError] = useState<string>();
  const active = vehicles.filter((vehicle) => !vehicle.archived);
  const archived = vehicles.filter((vehicle) => vehicle.archived);

  const restore = async (id: string) => {
    const result = await restoreVehicle(id);
    setError(result.ok ? undefined : result.error);
  };

  const addButton = canEdit && (
    <Button variant="primary" onClick={() => setEditing(null)}>
      <Plus className="size-4" aria-hidden />
      Agregar vehículo
    </Button>
  );

  return (
    <div className="grid gap-4">
      {error && <Notice tone="error">{error}</Notice>}
      {active.length === 0 ? (
        <EmptyState title="Aún no hay vehículos" action={addButton}>
          {canEdit
            ? "Agrega el primero con su placa para empezar a rastrearlo."
            : "Un administrador puede agregarlos aquí."}
        </EmptyState>
      ) : (
        <>
          {addButton && <div className="flex justify-end">{addButton}</div>}
          <Table label="Vehículos">
            <thead>
              <tr>
                <Th>Placa</Th>
                <Th>Vehículo</Th>
                <Th>Conductor</Th>
                <Th>Límite</Th>
                <Th>Dispositivo</Th>
                {canEdit && (
                  <Th>
                    <span className="sr-only">Acciones</span>
                  </Th>
                )}
              </tr>
            </thead>
            <tbody>
              {active.map((vehicle) => (
                <tr key={vehicle.id}>
                  <Td>
                    <Plate>{vehicle.plate}</Plate>
                  </Td>
                  <Td>
                    <span className="block font-semibold">{vehicle.name}</span>
                    <span className="text-sm text-ink-muted">
                      {VEHICLE_KIND_LABELS[vehicle.kind]}
                    </span>
                  </Td>
                  <Td>
                    {vehicle.driverName ?? <span className="text-ink-muted">Sin conductor</span>}
                  </Td>
                  <Td className="whitespace-nowrap">{vehicle.speedLimitKmh} km/h</Td>
                  <Td>
                    <Link
                      href={`/flota/${vehicle.id}`}
                      className="font-semibold whitespace-nowrap text-plate underline underline-offset-2"
                    >
                      {DEVICE_STATUS_LABELS[deviceStatus(vehicle.device, now)]}
                      <span className="sr-only"> de {vehicle.plate}</span>
                    </Link>
                  </Td>
                  {canEdit && (
                    <Td>
                      <div className="flex justify-end gap-2">
                        <Button size="sm" onClick={() => setEditing(vehicle)}>
                          Editar
                        </Button>
                        <Button size="sm" variant="quiet" onClick={() => setArchiving(vehicle)}>
                          Archivar
                        </Button>
                      </div>
                    </Td>
                  )}
                </tr>
              ))}
            </tbody>
          </Table>
        </>
      )}

      {archived.length > 0 && (
        <details className="mt-4">
          <summary className="font-semibold">Vehículos archivados ({archived.length})</summary>
          <ul className="mt-3 divide-y divide-line rounded-lg border border-line bg-sign">
            {archived.map((vehicle) => (
              <li key={vehicle.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <Plate>{vehicle.plate}</Plate>
                <span className="grow">{vehicle.name}</span>
                {canEdit && (
                  <Button size="sm" onClick={() => restore(vehicle.id)}>
                    Restaurar
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}

      {editing !== undefined && (
        <Dialog
          open
          onOpenChange={() => setEditing(undefined)}
          title={editing ? "Editar vehículo" : "Agregar vehículo"}
        >
          <VehicleForm
            vehicle={editing ?? undefined}
            drivers={drivers}
            onDone={() => setEditing(undefined)}
          />
        </Dialog>
      )}
      {archiving && (
        <ConfirmDialog
          title={`Archivar ${archiving.plate}`}
          description="Deja de aparecer en el mapa y su dispositivo deja de reportar. El historial se conserva y puedes restaurarlo."
          confirmLabel="Archivar vehículo"
          onConfirm={() => archiveVehicle(archiving.id)}
          onClose={() => setArchiving(undefined)}
        />
      )}
    </div>
  );
}
