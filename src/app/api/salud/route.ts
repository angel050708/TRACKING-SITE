import { isDatabaseUp } from "@/platform/health";

export const dynamic = "force-dynamic";

/** For the container health check: says only whether the app can work. */
export async function GET(): Promise<Response> {
  const ok = await isDatabaseUp();
  return Response.json(
    { ok },
    { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
