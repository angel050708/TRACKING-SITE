"use client";

import { ArrowLeft, LocateFixed } from "lucide-react";
import Link from "next/link";
import { Button, ButtonLink } from "@/components/ui/button";
import { Plate } from "@/components/ui/plate";
import { StatusMark } from "@/components/ui/status-mark";
import { cn } from "@/lib/cn";
import { formatSpeed } from "@/lib/format";
import { toDay } from "@/lib/time";
import { vehicleStatus, type LiveVehicle } from "@/modules/tracking/types";
import { useNow } from "./clock";
import { formatMoment, vehicleSummary } from "./vehicle-summary";

function Speed({ vehicle, offline }: { vehicle: LiveVehicle; offline: boolean }) {
  const speed = vehicle.state?.speedKmh ?? 0;
  const over = !offline && speed > vehicle.speedLimitKmh;
  return (
    <div>
      <p className="text-sm text-ink-muted">{offline ? "Última velocidad" : "Velocidad"}</p>
      <p className={cn("font-condensed text-4xl leading-none font-semibold", over && "text-stop")}>
        {formatSpeed(speed)}
      </p>
      <p className={cn("mt-1 text-sm", over ? "font-semibold text-stop" : "text-ink-muted")}>
        {over ? "Excede el límite de " : "Límite "}
        {formatSpeed(vehicle.speedLimitKmh)}
      </p>
    </div>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 border-b border-line py-2">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="text-right font-medium">{children}</dd>
    </div>
  );
}

type VehicleDetailProps = {
  vehicle: LiveVehicle;
  following: boolean;
  onFollowChange: (following: boolean) => void;
  onClose: () => void;
};

export function VehicleDetail({ vehicle, following, onFollowChange, onClose }: VehicleDetailProps) {
  const now = useNow();
  const { state } = vehicle;
  const status = vehicleStatus(state, now);

  return (
    <section aria-label={`Detalle de ${vehicle.plate}`} className="min-h-0 flex-1 overflow-y-auto">
      <div className="border-b border-line p-2">
        <Button variant="quiet" className="max-md:min-h-11" onClick={onClose} autoFocus>
          <ArrowLeft className="size-4" aria-hidden />
          Volver a la flota
        </Button>
      </div>
      <div className="grid gap-4 p-4">
        <header className="grid gap-2">
          <div className="flex items-center gap-3">
            <Plate>{vehicle.plate}</Plate>
            <h2 className="text-lg leading-tight font-semibold">{vehicle.name}</h2>
          </div>
          <p className="flex items-center gap-2">
            <StatusMark status={status} heading={state?.heading} />
            {/* The summary names the status except while moving, where it is the speed. */}
            {status === "MOVING" ? "En marcha" : vehicleSummary(state, now)}
          </p>
        </header>
        {state && <Speed vehicle={vehicle} offline={status === "OFFLINE"} />}
        <dl>
          <Fact label="Conductor">{vehicle.driverName ?? "Sin conductor"}</Fact>
          <Fact label="Batería">
            {state?.battery == null ? "Sin dato" : `${Math.round(state.battery)} %`}
          </Fact>
          <Fact label="Último reporte">
            {state ? formatMoment(state.receivedAt, now) : "Ninguno"}
          </Fact>
        </dl>
        {state && (
          <Button
            variant={following ? "primary" : "secondary"}
            className="min-h-11"
            aria-pressed={following}
            onClick={() => onFollowChange(!following)}
          >
            <LocateFixed className="size-4" aria-hidden />
            Seguir
          </Button>
        )}
        <div className="grid grid-cols-2 gap-2">
          <ButtonLink
            className="min-h-11"
            href={`/recorridos?vehiculo=${vehicle.id}&dia=${toDay(now)}`}
          >
            Recorrido de hoy
          </ButtonLink>
          <Link
            href={`/flota/${vehicle.id}`}
            className="flex min-h-11 items-center justify-center font-semibold text-plate underline underline-offset-4"
          >
            Ver ficha
          </Link>
        </div>
      </div>
    </section>
  );
}
