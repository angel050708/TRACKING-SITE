import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Page } from "@/components/ui/page";
import { Plate } from "@/components/ui/plate";
import { formatDateTime, formatTime } from "@/lib/time";
import { DEVICE_STATUS_LABELS, deviceStatus, VEHICLE_KIND_LABELS } from "@/modules/fleet/domain";
import { getVehicle } from "@/modules/fleet/queries";
import { idSchema } from "@/modules/fleet/schemas";
import { can } from "@/modules/identity/domain";
import { requirePermission } from "@/modules/identity/session";
import { DevicePanel } from "../_components/device-panel";

export const metadata: Metadata = { title: "Dispositivo del vehículo" };

type Vehicle = NonNullable<Awaited<ReturnType<typeof getVehicle>>>;

function describeDevice({ device }: Vehicle, now: number): string {
  const status = deviceStatus(device, now);
  if (status === "WAITING") {
    return `Esperando que el teléfono se vincule. El código vence a las ${formatTime(device!.pairingExpiresAt!)}.`;
  }
  if (status === "PAIRED") {
    const kind = device!.kind === "PHONE" ? "Teléfono vinculado" : "GPS físico con token";
    return `${kind} desde el ${formatDateTime(device!.pairedAt!)}.`;
  }
  return "Este vehículo no tiene ningún dispositivo que reporte su ubicación.";
}

export default async function VehiclePage({ params }: { params: Promise<{ vehicleId: string }> }) {
  const actor = await requirePermission("fleet:read");
  const id = idSchema.safeParse((await params).vehicleId);
  const vehicle = id.success ? await getVehicle(id.data) : null;
  if (!vehicle) notFound();
  // eslint-disable-next-line react-hooks/purity -- server component, rendered once per request
  const status = deviceStatus(vehicle.device, Date.now());

  return (
    <Page title={vehicle.name} actions={<Plate>{vehicle.plate}</Plate>} className="max-w-3xl">
      <p className="mb-6 text-ink-muted">
        {VEHICLE_KIND_LABELS[vehicle.kind]}. {vehicle.driverName ?? "Sin conductor"}.{" "}
        <Link href="/flota" className="font-semibold text-plate underline underline-offset-2">
          Volver a la flota
        </Link>
      </p>
      <section
        aria-labelledby="device-title"
        className="rounded-lg border border-line bg-sign p-5 sm:p-6"
      >
        <h2 id="device-title" className="font-condensed text-2xl font-semibold">
          Dispositivo
        </h2>
        <p className="mt-2 text-lg font-semibold">{DEVICE_STATUS_LABELS[status]}</p>
        <p className="text-ink-muted">
          {/* eslint-disable-next-line react-hooks/purity -- same request-time clock */}
          {describeDevice(vehicle, Date.now())}
        </p>
        <p className="mt-2">
          {vehicle.lastSignalAt
            ? `Última señal recibida: ${formatDateTime(vehicle.lastSignalAt)}.`
            : "Todavía no se ha recibido ninguna señal."}
        </p>
        {vehicle.archived ? (
          <p className="mt-4 font-semibold">
            El vehículo está archivado. Restáuralo para vincular un dispositivo.
          </p>
        ) : (
          can(actor.role, "fleet:write") && <DevicePanel vehicleId={vehicle.id} status={status} />
        )}
      </section>
    </Page>
  );
}
