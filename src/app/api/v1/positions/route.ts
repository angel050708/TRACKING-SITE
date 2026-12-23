import { positionsSchema } from "@/modules/tracking/input";
import { findDeviceVehicle, ingestPositions } from "@/modules/tracking/service";
import { toPublicError } from "@/platform/errors";
import { parseInput } from "@/platform/validation";
import { windowLimit } from "@/platform/window-limit";

// 500 positions with every field fit well within this.
const MAX_BODY_BYTES = 256 * 1024;

const allowDevice = windowLimit(60, 60_000);
/** One batch at a time per vehicle, so a device cannot fill the connection pool waiting on its own lock. */
const busy = new Set<string>();

const fail = (status: number, error: string) => Response.json({ error }, { status });

/** The body as text, or null once it exceeds the limit (Content-Length may be absent or false). */
async function readBody(request: Request): Promise<string | null> {
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of request.body ?? []) {
    size += chunk.byteLength;
    if (size > MAX_BODY_BYTES) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

export async function POST(request: Request): Promise<Response> {
  try {
    const token = /^Bearer (\S+)$/.exec(request.headers.get("authorization") ?? "")?.[1];
    const vehicleId = token ? await findDeviceVehicle(token) : null;
    if (!vehicleId) return fail(401, "Dispositivo no autorizado");

    if (!allowDevice(vehicleId) || busy.has(vehicleId)) {
      return fail(429, "Demasiados envíos. Espera unos segundos y reintenta.");
    }

    const text = await readBody(request);
    if (text === null) return fail(400, "El envío es demasiado grande");
    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch {
      return fail(400, "El cuerpo no es JSON válido");
    }
    const { positions } = parseInput(positionsSchema, json);
    if (busy.has(vehicleId)) return fail(429, "Ya hay un envío de este vehículo en curso.");
    busy.add(vehicleId);
    try {
      return Response.json(await ingestPositions(vehicleId, positions));
    } finally {
      busy.delete(vehicleId);
    }
  } catch (error) {
    const { status, message } = toPublicError(error);
    if (status >= 500) console.error(error);
    return fail(status, message);
  }
}
