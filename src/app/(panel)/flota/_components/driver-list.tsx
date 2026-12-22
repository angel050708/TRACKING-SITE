"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { CheckboxField, TextField } from "@/components/ui/field";
import { EmptyState } from "@/components/ui/page";
import { Plate } from "@/components/ui/plate";
import { Table, Td, Th } from "@/components/ui/table";
import { createDriver, updateDriver } from "@/modules/fleet/actions";
import type { DriverRow } from "@/modules/fleet/queries";
import { FormFooter } from "./form-footer";
import { useActionForm } from "./use-action-form";

function DriverForm({ driver, onDone }: { driver?: DriverRow; onDone: () => void }) {
  const form = useActionForm((data) => {
    const input = { ...Object.fromEntries(data), active: data.get("active") === "on" };
    return driver ? updateDriver(driver.id, input) : createDriver(input);
  }, onDone);

  return (
    <form onSubmit={form.onSubmit} className="grid gap-4">
      <TextField
        label="Nombre"
        name="name"
        defaultValue={driver?.name}
        error={form.fieldError("name")}
        required
      />
      <TextField
        label="Teléfono"
        name="phone"
        type="tel"
        defaultValue={driver?.phone ?? ""}
        hint="Opcional."
        error={form.fieldError("phone")}
      />
      <CheckboxField
        label="Activo (se puede asignar a vehículos)"
        name="active"
        defaultChecked={driver?.active ?? true}
      />
      <FormFooter error={form.error} pending={form.pending} label="Guardar conductor" />
    </form>
  );
}

export function DriverList({ drivers, canEdit }: { drivers: DriverRow[]; canEdit: boolean }) {
  /** `null` is a new driver. */
  const [editing, setEditing] = useState<DriverRow | null>();

  const addButton = canEdit && (
    <Button variant="primary" onClick={() => setEditing(null)}>
      <Plus className="size-4" aria-hidden />
      Agregar conductor
    </Button>
  );

  return (
    <div className="grid gap-4">
      {drivers.length === 0 ? (
        <EmptyState title="Aún no hay conductores" action={addButton}>
          {canEdit
            ? "Agrégalos para saber quién maneja cada vehículo."
            : "Un administrador puede agregarlos aquí."}
        </EmptyState>
      ) : (
        <>
          {addButton && <div className="flex justify-end">{addButton}</div>}
          <Table label="Conductores">
            <thead>
              <tr>
                <Th>Nombre</Th>
                <Th>Teléfono</Th>
                <Th>Vehículos</Th>
                <Th>Estado</Th>
                {canEdit && (
                  <Th>
                    <span className="sr-only">Acciones</span>
                  </Th>
                )}
              </tr>
            </thead>
            <tbody>
              {drivers.map((driver) => (
                <tr key={driver.id}>
                  <Td className="font-semibold">{driver.name}</Td>
                  <Td className="whitespace-nowrap">
                    {driver.phone ? (
                      <a href={`tel:${driver.phone}`} className="underline underline-offset-2">
                        {driver.phone}
                      </a>
                    ) : (
                      <span className="text-ink-muted">Sin teléfono</span>
                    )}
                  </Td>
                  <Td>
                    <div className="flex flex-wrap gap-1.5">
                      {driver.plates.map((plate) => (
                        <Plate key={plate}>{plate}</Plate>
                      ))}
                      {driver.plates.length === 0 && (
                        <span className="text-ink-muted">Ninguno</span>
                      )}
                    </div>
                  </Td>
                  <Td>{driver.active ? "Activo" : "Inactivo"}</Td>
                  {canEdit && (
                    <Td className="text-right">
                      <Button size="sm" onClick={() => setEditing(driver)}>
                        Editar
                      </Button>
                    </Td>
                  )}
                </tr>
              ))}
            </tbody>
          </Table>
        </>
      )}
      {editing !== undefined && (
        <Dialog
          open
          onOpenChange={() => setEditing(undefined)}
          title={editing ? "Editar conductor" : "Agregar conductor"}
        >
          <DriverForm driver={editing ?? undefined} onDone={() => setEditing(undefined)} />
        </Dialog>
      )}
    </div>
  );
}
