import { z } from "zod";
import { pairDevice } from "@/modules/fleet/service";
import { AppError, toPublicError, ValidationError } from "@/platform/errors";
import { requestIpKey } from "@/platform/request-ip";
import { parseInput } from "@/platform/validation";

const bodySchema = z.object({ code: z.string().min(1).max(32) });

const noStore = { "Cache-Control": "no-store" };

export async function POST(request: Request): Promise<Response> {
  try {
    const body: unknown = await request.json().catch(() => null);
    const { code } = parseInput(bodySchema, body);
    return Response.json(await pairDevice(code, requestIpKey(request.headers)), {
      headers: noStore,
    });
  } catch (error) {
    if (!(error instanceof AppError)) console.error(error);
    const { status, ...publicError } = toPublicError(error);
    const message =
      error instanceof ValidationError ? "Envía el código de vinculación." : publicError.message;
    return Response.json(
      { error: { code: publicError.code, message } },
      { status, headers: noStore },
    );
  }
}
