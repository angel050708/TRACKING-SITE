import Link from "next/link";
import { Plate } from "@/components/ui/plate";
import { formatDateTime, formatDuration, toDay } from "@/lib/time";
import { alertPhrase, type AlertListItem } from "@/modules/alerts/domain";
import { AcknowledgeOne } from "./acknowledge-buttons";

export function AlertRow({
  alert,
  canAcknowledge,
}: {
  alert: AlertListItem;
  canAcknowledge: boolean;
}) {
  const phrase = alertPhrase(alert);
  const lasted = alert.endedAt !== null && (alert.type === "SPEEDING" || alert.type === "OFFLINE");
  return (
    <li className="grid items-center gap-x-6 gap-y-2 border-b border-line px-4 py-3 last:border-b-0 sm:grid-cols-[minmax(0,1fr)_auto] lg:grid-cols-[17rem_minmax(0,1fr)_auto_10rem]">
      <div className="flex items-center gap-2.5 sm:max-lg:col-span-2">
        <Plate>{alert.plate}</Plate>
        <span className="font-semibold">{alert.vehicleName}</span>
      </div>
      <div>
        <p className="font-semibold">{phrase}</p>
        <p className="text-sm text-ink-muted">
          <time dateTime={new Date(alert.occurredAt).toISOString()}>
            {formatDateTime(alert.occurredAt)}
          </time>
          {lasted && `, duró ${formatDuration(alert.endedAt! - alert.occurredAt)}`}
        </p>
      </div>
      <Link
        href={`/recorridos?vehiculo=${alert.vehicleId}&dia=${toDay(alert.occurredAt)}`}
        aria-label={`Ver el recorrido de ${alert.plate} de ese día`}
        className="inline-flex min-h-8 items-center text-sm font-semibold text-plate hover:underline"
      >
        Ver recorrido
      </Link>
      <div className="sm:max-lg:col-span-2 lg:text-right">
        {alert.acknowledgedAt === null ? (
          canAcknowledge ? (
            <AcknowledgeOne id={alert.id} label={`${alert.plate}, ${phrase}`} />
          ) : (
            <p className="text-sm text-ink-muted">Pendiente</p>
          )
        ) : (
          <p className="text-sm text-ink-muted">
            Atendida por {alert.acknowledgedByName ?? "un usuario eliminado"}
            <br />
            {formatDateTime(alert.acknowledgedAt)}
          </p>
        )}
      </div>
    </li>
  );
}
