import type { Metadata } from "next";
import Link from "next/link";
import { Page } from "@/components/ui/page";
import { cn } from "@/lib/cn";
import { listDrivers, listVehicles } from "@/modules/fleet/queries";
import { can } from "@/modules/identity/domain";
import { requirePermission } from "@/modules/identity/session";
import { DriverList } from "./_components/driver-list";
import { VehicleList } from "./_components/vehicle-list";

export const metadata: Metadata = { title: "Flota" };

const VIEWS = [
  { id: "vehiculos", label: "Vehículos", href: "/flota" },
  { id: "conductores", label: "Conductores", href: "/flota?vista=conductores" },
];

export default async function FleetPage({
  searchParams,
}: {
  searchParams: Promise<{ vista?: string | string[] }>;
}) {
  const actor = await requirePermission("fleet:read");
  const view = (await searchParams).vista === "conductores" ? "conductores" : "vehiculos";
  const canEdit = can(actor.role, "fleet:write");
  const seesContacts = can(actor.role, "contacts:read");
  // Left out on the server: hiding a phone number only on the screen would still send it.
  const drivers = (await listDrivers()).map((driver) =>
    seesContacts ? driver : { ...driver, phone: null },
  );

  return (
    <Page title="Flota">
      <nav aria-label="Secciones de flota" className="mb-5 flex gap-1 border-b border-line">
        {VIEWS.map((item) => (
          <Link
            key={item.id}
            href={item.href}
            aria-current={view === item.id ? "page" : undefined}
            className={cn(
              "-mb-px flex min-h-10 items-center border-b-2 px-3 font-semibold",
              view === item.id ? "border-plate text-plate" : "border-transparent text-ink-muted",
            )}
          >
            {item.label}
          </Link>
        ))}
      </nav>
      {view === "conductores" ? (
        <DriverList drivers={drivers} canEdit={canEdit} />
      ) : (
        <VehicleList
          vehicles={await listVehicles()}
          drivers={drivers}
          canEdit={canEdit}
          // eslint-disable-next-line react-hooks/purity -- server component, rendered once per request
          now={Date.now()}
        />
      )}
    </Page>
  );
}
