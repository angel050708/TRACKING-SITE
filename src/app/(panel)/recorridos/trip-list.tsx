import { formatKm, formatSpeed } from "@/lib/format";
import { formatDuration, formatTime } from "@/lib/time";
import type { TripView } from "@/modules/tracking/types";

type TripListProps = {
  trips: TripView[];
  cursor: number;
  onChoose: (trip: TripView) => void;
};

/** The day's trips and the stops between them. */
export function TripList({ trips, cursor, onChoose }: TripListProps) {
  if (trips.length === 0) {
    return <p className="p-4 text-ink-muted">No hubo viajes este día.</p>;
  }
  return (
    <ol aria-label="Viajes y paradas">
      {trips.map((trip, index) => {
        const previousEnd = trips[index - 1]?.endedAt;
        const current = cursor >= trip.startedAt && cursor <= (trip.endedAt ?? Infinity);
        return (
          <li key={trip.id}>
            {previousEnd != null && (
              <p className="border-b border-line bg-concrete px-4 py-1.5 text-sm text-ink-muted">
                Detenido {formatDuration(trip.startedAt - previousEnd)}
              </p>
            )}
            <button
              type="button"
              aria-current={current || undefined}
              onClick={() => onChoose(trip)}
              className="block w-full border-b border-line px-4 py-3 text-left hover:bg-concrete focus-visible:-outline-offset-2 aria-current:bg-plate-tint"
            >
              <span className="flex justify-between gap-3 font-semibold">
                <span>
                  {formatTime(trip.startedAt)} a{" "}
                  {trip.endedAt === null ? "ahora" : formatTime(trip.endedAt)}
                </span>
                <span>{formatKm(trip.distanceM)}</span>
              </span>
              <span className="flex justify-between gap-3 text-sm text-ink-muted">
                <span>
                  {trip.endedAt === null
                    ? "En curso"
                    : formatDuration(trip.endedAt - trip.startedAt)}
                </span>
                <span>Máxima {formatSpeed(trip.maxSpeedKmh)}</span>
              </span>
              {trip.driverName && <span className="block text-sm">{trip.driverName}</span>}
            </button>
          </li>
        );
      })}
    </ol>
  );
}
