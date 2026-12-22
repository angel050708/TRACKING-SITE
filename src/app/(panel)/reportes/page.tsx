import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { EmptyState, Notice, Page } from "@/components/ui/page";
import { formatDay, today } from "@/lib/time";
import { requirePermission } from "@/modules/identity/session";
import {
  daysBetween,
  parseRange,
  RANGE_LABELS,
  rangeSearchParams,
  reportTotals,
  type RangePreset,
  type ReportRange,
} from "@/modules/reports/domain";
import { getDailyDistance, getReportRows } from "@/modules/reports/queries";
import { getDayStrips } from "@/modules/tracking/queries";
import { ReportTable } from "./report-table";

export const metadata = { title: "Reportes" };

function RangePicker({ range }: { range: ReportRange }) {
  const presets = Object.keys(RANGE_LABELS) as RangePreset[];
  return (
    <div className="mb-5 grid gap-3">
      <nav aria-label="Rango de fechas" className="flex flex-wrap gap-2">
        {presets.map((preset) => (
          <Link
            key={preset}
            href={`/reportes?${rangeSearchParams({ ...range, preset })}`}
            aria-current={preset === range.preset ? "page" : undefined}
            className={buttonClass({
              variant: preset === range.preset ? "primary" : "secondary",
              size: "sm",
            })}
          >
            {RANGE_LABELS[preset]}
          </Link>
        ))}
      </nav>
      {range.preset === "personalizado" && (
        <form
          key={`${range.from}${range.to}`}
          action="/reportes"
          className="flex flex-wrap items-end gap-3"
        >
          <input type="hidden" name="rango" value="personalizado" />
          <TextField label="Desde" name="desde" type="date" defaultValue={range.from} required />
          <TextField label="Hasta" name="hasta" type="date" defaultValue={range.to} required />
          <button type="submit" className={buttonClass()}>
            Ver rango
          </button>
        </form>
      )}
    </div>
  );
}

export default async function ReportsPage({ searchParams }: PageProps<"/reportes">) {
  await requirePermission("fleet:read");
  const range = parseRange(await searchParams, today());
  const singleDay = range.from === range.to;
  const rows = await getReportRows(range);
  const [strips, daily] = await Promise.all([
    singleDay
      ? getDayStrips(
          rows.map((row) => row.vehicleId),
          range.from,
        )
      : undefined,
    singleDay ? undefined : getDailyDistance(range),
  ]);

  return (
    <Page
      title="Reportes"
      actions={
        rows.length > 0 && (
          // A plain link: the browser downloads the file instead of navigating.
          <a href={`/reportes/csv?${rangeSearchParams(range)}`} className={buttonClass()} download>
            Descargar CSV
          </a>
        )
      }
    >
      <RangePicker range={range} />
      {range.problem && (
        <div className="mb-4">
          <Notice tone="warning">{range.problem}</Notice>
        </div>
      )}
      <p className="mb-4 text-ink-muted">
        {singleDay
          ? formatDay(range.from)
          : `Del ${formatDay(range.from)} al ${formatDay(range.to)}`}
        . Cada viaje cuenta en el día en que empezó, aunque termine después.
      </p>
      {rows.length === 0 ? (
        <EmptyState title="No hay vehículos para reportar">
          Registra vehículos en Flota y vincula su dispositivo para ver aquí sus recorridos.
        </EmptyState>
      ) : (
        <ReportTable
          rows={rows}
          totals={reportTotals(rows)}
          day={range.to}
          days={singleDay ? [] : daysBetween(range.from, range.to)}
          strips={strips}
          daily={daily}
        />
      )}
    </Page>
  );
}
