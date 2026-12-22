import { today } from "@/lib/time";
import { getActor } from "@/modules/identity/session";
import { reportCsv } from "@/modules/reports/csv";
import { parseRange } from "@/modules/reports/domain";
import { getReportRows } from "@/modules/reports/queries";

export async function GET(request: Request): Promise<Response> {
  if (!(await getActor())) {
    return new Response("Inicia sesión para descargar el reporte.", { status: 401 });
  }
  const params = Object.fromEntries(new URL(request.url).searchParams);
  const range = parseRange(params, today());
  return new Response(reportCsv(await getReportRows(range), range), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="reporte_${range.from}_${range.to}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
