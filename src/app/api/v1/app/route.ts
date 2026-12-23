import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { getEnv } from "@/platform/env";
import { requestIpKey } from "@/platform/request-ip";
import { windowLimit } from "@/platform/window-limit";

const allowDownload = windowLimit(30, 10 * 60_000);

/** Headers of the APK, or null when this site has none. */
async function apkHeaders(): Promise<Record<string, string> | null> {
  const path = getEnv().ANDROID_APK;
  const file = path ? await stat(path).catch(() => null) : null;
  if (!file?.isFile()) return null;
  return {
    "Content-Type": "application/vnd.android.package-archive",
    "Content-Length": String(file.size),
    "Content-Disposition": 'attachment; filename="tracking-conductor.apk"',
    "Cache-Control": "no-cache",
  };
}

const notFound = () => new Response(null, { status: 404 });

export async function HEAD(): Promise<Response> {
  const headers = await apkHeaders();
  return headers ? new Response(null, { headers }) : notFound();
}

/** The driver app, installed straight from the browser. */
export async function GET(request: Request): Promise<Response> {
  const headers = await apkHeaders();
  if (!headers) return notFound();
  if (!allowDownload(requestIpKey(request.headers))) {
    return new Response("Demasiadas descargas. Espera diez minutos y vuelve a probar.", {
      status: 429,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Retry-After": "600" },
    });
  }
  const file = Readable.toWeb(createReadStream(getEnv().ANDROID_APK));
  return new Response(file as ReadableStream<Uint8Array>, { headers });
}
