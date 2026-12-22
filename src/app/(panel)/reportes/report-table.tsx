import Link from "next/link";
import { Plate } from "@/components/ui/plate";
import { RoadStrip } from "@/components/ui/road-strip";
import { Table, Td, Th } from "@/components/ui/table";
import { formatKm, formatSpeed } from "@/lib/format";
import { dayStart, formatDay, formatDuration } from "@/lib/time";
import type { ReportRow, ReportTotals } from "@/modules/reports/domain";
import type { DayStripData } from "@/modules/tracking/types";

/** One bar per day; `max` is shared by all rows so vehicles can be compared. */
function DayBars({
  days,
  distance,
  max,
  plate,
}: {
  days: string[];
  distance: Record<string, number>;
  max: number;
  plate: string;
}) {
  const active = days.filter((day) => (distance[day] ?? 0) > 0);
  const best = active.toSorted((a, b) => distance[b]! - distance[a]!)[0];
  const summary = best
    ? `${active.length} de ${days.length} días con recorrido; el mayor, ${formatKm(distance[best]!)} el ${formatDay(best)}`
    : "sin recorrido en el rango";
  return (
    <div
      role="img"
      aria-label={`Distancia por día de ${plate}: ${summary}`}
      className="flex h-10 items-end gap-px border-b border-line-strong"
    >
      {days.map((day) => {
        const metres = distance[day] ?? 0;
        return (
          <span
            key={day}
            title={`${formatDay(day)}: ${formatKm(metres)}`}
            className="flex h-full min-w-px flex-1 items-end"
          >
            <span
              className="w-full bg-asphalt"
              style={{ height: metres > 0 ? `${Math.max((metres / max) * 100, 6)}%` : 0 }}
            />
          </span>
        );
      })}
    </div>
  );
}

function Figures({ row }: { row: ReportTotals }) {
  return (
    <>
      <Td className="text-right">{row.trips}</Td>
      <Td className="text-right whitespace-nowrap">{formatKm(row.distanceM)}</Td>
      <Td className="text-right whitespace-nowrap">{formatDuration(row.drivingMs)}</Td>
      <Td className="text-right whitespace-nowrap">{formatSpeed(row.maxSpeedKmh)}</Td>
      <Td className="text-right">{row.alerts}</Td>
    </>
  );
}

type ReportTableProps = {
  rows: ReportRow[];
  totals: ReportTotals;
  /** The day the route links open. */
  day: string;
  days: string[];
  /** Present when the range is a single day. */
  strips?: Record<string, DayStripData>;
  daily?: Record<string, Record<string, number>>;
};

export function ReportTable({ rows, totals, day, days, strips, daily }: ReportTableProps) {
  const max = Math.max(1, ...Object.values(daily ?? {}).flatMap((byDay) => Object.values(byDay)));
  return (
    <Table label="Resumen por vehículo">
      <thead>
        <tr>
          <Th>Vehículo</Th>
          <Th className="text-right">Viajes</Th>
          <Th className="text-right">Distancia</Th>
          <Th className="text-right">En marcha</Th>
          <Th className="text-right">Máxima</Th>
          <Th className="text-right">Alertas</Th>
          <Th className="w-full min-w-72">{strips ? "Día completo" : "Distancia por día"}</Th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => (
          <tr key={row.vehicleId}>
            <Td>
              <Link
                href={`/recorridos?vehiculo=${row.vehicleId}&dia=${day}`}
                className="flex min-h-10 items-center gap-2.5 whitespace-nowrap hover:underline"
              >
                <Plate>{row.plate}</Plate>
                <span className="font-semibold text-plate">{row.name}</span>
              </Link>
            </Td>
            <Figures row={row} />
            <Td>
              {strips ? (
                <RoadStrip
                  data={
                    strips[row.vehicleId] ?? { dayStart: dayStart(day), drives: [], alerts: [] }
                  }
                  label={`Recorrido de ${row.plate}: ${row.trips} viajes, ${formatDuration(row.drivingMs)} en marcha`}
                  showHours={index === rows.length - 1}
                />
              ) : (
                <DayBars
                  days={days}
                  distance={daily?.[row.vehicleId] ?? {}}
                  max={max}
                  plate={row.plate}
                />
              )}
            </Td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr className="border-t-2 border-line-strong font-semibold">
          <Td>Total de la flota</Td>
          <Figures row={totals} />
          <Td />
        </tr>
      </tfoot>
    </Table>
  );
}
