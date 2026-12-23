import Link from "next/link";
import Form from "next/form";
import { buttonClass } from "@/components/ui/button";
import { SelectField, TextField } from "@/components/ui/field";
import { EmptyState, Page } from "@/components/ui/page";
import { ALERT_TYPE_LABELS } from "@/modules/alerts/domain";
import { alertSearchParams, parseAlertFilter, parseCursor } from "@/modules/alerts/filters";
import { countAcknowledgeable, listAlerts } from "@/modules/alerts/queries";
import { listVehicleOptions } from "@/modules/fleet/queries";
import { can } from "@/modules/identity/domain";
import { requirePermission } from "@/modules/identity/session";
import { AcknowledgeAll } from "./acknowledge-buttons";
import { AlertRow } from "./alert-row";

export const metadata = { title: "Alertas" };

export default async function AlertsPage({ searchParams }: PageProps<"/alertas">) {
  const actor = await requirePermission("fleet:read");
  const canAcknowledge = can(actor.role, "alerts:acknowledge");
  const params = await searchParams;
  const filter = parseAlertFilter(params);
  const cursor = parseCursor(params.antes);
  const [{ alerts, nextCursor, loadedAt }, vehicles] = await Promise.all([
    listAlerts(filter, cursor),
    listVehicleOptions(),
  ]);
  const pending = await countAcknowledgeable(filter, loadedAt);
  const query = alertSearchParams(filter);
  const filtered = [...query.keys()].length > 0;
  const olderQuery = new URLSearchParams(query);
  if (nextCursor) olderQuery.set("antes", nextCursor);

  return (
    <Page
      title="Alertas"
      actions={
        canAcknowledge &&
        pending > 0 && (
          <AcknowledgeAll count={pending} params={Object.fromEntries(query)} until={loadedAt} />
        )
      }
    >
      <Form
        key={query.toString()}
        action="/alertas"
        className="mb-5 grid grid-cols-2 items-end gap-3 sm:grid-cols-3 lg:grid-cols-[repeat(5,minmax(0,1fr))_auto]"
      >
        <SelectField label="Vehículo" name="vehiculo" defaultValue={filter.vehicleId ?? ""}>
          <option value="">Todos</option>
          {vehicles.map((vehicle) => (
            <option key={vehicle.id} value={vehicle.id}>
              {vehicle.plate}, {vehicle.name}
            </option>
          ))}
        </SelectField>
        <SelectField label="Tipo" name="tipo" defaultValue={filter.type ?? ""}>
          <option value="">Todos</option>
          {Object.entries(ALERT_TYPE_LABELS).map(([type, label]) => (
            <option key={type} value={type}>
              {label}
            </option>
          ))}
        </SelectField>
        <TextField label="Desde" name="desde" type="date" defaultValue={filter.from ?? ""} />
        <TextField label="Hasta" name="hasta" type="date" defaultValue={filter.to ?? ""} />
        <SelectField label="Mostrar" name="ver" defaultValue={filter.onlyPending ? "" : "todas"}>
          <option value="">Solo pendientes</option>
          <option value="todas">Todas</option>
        </SelectField>
        <button type="submit" className={buttonClass()}>
          Filtrar
        </button>
      </Form>

      {alerts.length === 0 ? (
        <EmptyState
          title={filtered ? "Ninguna alerta coincide" : "No hay alertas pendientes"}
          action={
            <Link href={filtered ? "/alertas" : "/alertas?ver=todas"} className={buttonClass()}>
              {filtered ? "Quitar filtros" : "Ver las atendidas"}
            </Link>
          }
        >
          {filtered
            ? "Cambia las fechas, el vehículo o muestra también las atendidas."
            : "Aquí aparecen las salidas de geocerca, los excesos de velocidad y los equipos sin señal."}
        </EmptyState>
      ) : (
        <ul aria-label="Alertas" className="rounded-lg border border-line bg-sign">
          {alerts.map((alert) => (
            <AlertRow key={alert.id} alert={alert} canAcknowledge={canAcknowledge} />
          ))}
        </ul>
      )}

      {(cursor || nextCursor) && (
        <nav aria-label="Páginas" className="mt-4 flex flex-wrap justify-between gap-3">
          {cursor ? (
            <Link href={`/alertas?${query}`} className={buttonClass()}>
              Volver a las más recientes
            </Link>
          ) : (
            <span />
          )}
          {nextCursor && (
            <Link href={`/alertas?${olderQuery}`} className={buttonClass()}>
              Ver más antiguas
            </Link>
          )}
        </nav>
      )}
    </Page>
  );
}
