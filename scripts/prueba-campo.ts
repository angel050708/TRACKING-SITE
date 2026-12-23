import { formatDateTime, formatDuration } from "../src/lib/time";
import { coverage, type Verdict } from "../src/modules/tracking/domain/coverage";
import { getDb } from "../src/platform/db";

// Closing test of the driver app: how much of a drive with the screen off reached the office.
// Usage: tsx scripts/prueba-campo.ts PLACA "2026-12-24 08:00" "2026-12-24 12:00"   (hora de Honduras)

const VERDICTS: Record<Verdict, string> = {
  pass: "PASA",
  fail: "NO PASA: llegó menos del 95 % o faltan puntos al inicio o al final.",
  review:
    "REVISAR: hay un hueco largo que terminó donde empezó. Pasa solo si el vehículo estuvo parado.",
  stillVehicle: "SIN RESULTADO: el vehículo no se movió.",
};
const localTime = (text = "") => Date.parse(`${text.trim().replace(" ", "T")}:00-06:00`);

async function main() {
  const [plate = "", fromText, toText] = process.argv.slice(2);
  const [from, to] = [localTime(fromText), localTime(toText)];
  if (!plate || !(to > from)) {
    throw new Error('Uso: prueba-campo PLACA "2026-12-24 08:00" "2026-12-24 12:00"');
  }
  const db = getDb();
  const vehicle = await db.vehicle.findUnique({ where: { plate: plate.toUpperCase() } });
  if (!vehicle) throw new Error(`No hay un vehículo con placa ${plate}`);
  const rows = await db.position.findMany({
    where: { vehicleId: vehicle.id, recordedAt: { gte: new Date(from), lte: new Date(to) } },
    orderBy: { recordedAt: "asc" },
    select: { lat: true, lng: true, speedKmh: true, recordedAt: true },
  });
  await db.$disconnect();

  const points = rows.map((row) => ({ ...row, recordedAt: row.recordedAt.getTime() }));
  const { movingMinutes, missedMinutes, percent, gaps, verdict } = coverage(points, from, to);
  console.log(`${vehicle.name}, ${vehicle.plate}: ${points.length} puntos`);
  console.log(`Minutos en marcha: ${movingMinutes} con puntos, ${missedMinutes.toFixed(1)} sin`);
  if (percent !== null) console.log(`Cobertura: ${percent.toFixed(1)} % (se pide 95 %)`);
  console.log(VERDICTS[verdict]);
  if (gaps.length > 0) console.log("Huecos de más de un minuto, los 10 más largos:");
  for (const gap of gaps.slice(0, 10)) {
    const length = formatDuration(gap.to - gap.from);
    console.log(`  ${formatDateTime(gap.from)}: ${length}, ${Math.round(gap.distanceM)} m`);
  }
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exit(1);
});
