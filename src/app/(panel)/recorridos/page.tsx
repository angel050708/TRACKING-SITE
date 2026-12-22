import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState, Page } from "@/components/ui/page";
import { addDays, formatDay, today } from "@/lib/time";
import { listVehicleOptions } from "@/modules/fleet/queries";
import { requirePermission } from "@/modules/identity/session";
import { getDayHistory } from "@/modules/tracking/queries";
import { DayReplay } from "./day-replay";
import { parseDay } from "./playback";
import { RouteToolbar } from "./route-toolbar";
import { routeUrl } from "./route-url";

export const metadata: Metadata = { title: "Recorridos" };

type SearchParams = Promise<{ vehiculo?: string | string[]; dia?: string | string[] }>;

export default async function RoutesPage({ searchParams }: { searchParams: SearchParams }) {
  await requirePermission("fleet:read");
  const { vehiculo, dia } = await searchParams;
  const vehicles = await listVehicleOptions();
  const vehicle = vehicles.find(({ id }) => id === vehiculo) ?? vehicles[0];

  if (!vehicle) {
    return (
      <Page title="Recorridos">
        <EmptyState
          title="Todavía no hay vehículos"
          action={<ButtonLink href="/flota">Ir a Flota</ButtonLink>}
        >
          Agrega un vehículo y vincula su dispositivo para ver sus recorridos.
        </EmptyState>
      </Page>
    );
  }

  const day = parseDay(dia, today());
  const history = await getDayHistory(vehicle.id, day);

  return (
    <div className="flex h-full flex-col max-lg:h-auto">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-b border-line bg-sign px-4 py-3">
        <h1 className="font-condensed text-[2.125rem] leading-none font-semibold">Recorridos</h1>
        <RouteToolbar vehicles={vehicles} vehicleId={vehicle.id} day={day} today={today()} />
      </header>
      {history && history.points.length > 0 ? (
        // A new vehicle or day starts its own playback.
        <DayReplay key={`${vehicle.id} ${day}`} history={history} />
      ) : (
        <div className="p-4 sm:p-8">
          <EmptyState
            title={`Sin recorrido el ${formatDay(day)}`}
            action={
              <ButtonLink href={routeUrl(vehicle.id, addDays(day, -1))} className="min-h-11">
                Ver el día anterior
              </ButtonLink>
            }
          >
            {vehicle.name} no envió posiciones ese día.
          </EmptyState>
        </div>
      )}
    </div>
  );
}
