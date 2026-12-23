import { NextResponse, type NextRequest } from "next/server";
import { requestIpKey } from "@/platform/request-ip";
import { contentSecurityPolicy } from "@/platform/security-headers";
import { windowLimit } from "@/platform/window-limit";

const HEADER = "Content-Security-Policy";

const MINUTE = 60_000;
const allowPage = windowLimit(300, MINUTE); // links are fetched ahead of the click, so one visit is several
const allowHeavyPage = windowLimit(60, MINUTE);

function isTooFast(request: NextRequest): boolean {
  const address = requestIpKey(request.headers);
  if (address === "direct") return false; // without a trusted proxy everyone shares this key
  const heavy = /^\/(recorridos|reportes)/.test(request.nextUrl.pathname);
  return !allowPage(address) || (heavy && !allowHeavyPage(address));
}

/** Gives every page a fresh nonce. Next reads it from the request header and puts it on its scripts. */
export function proxy(request: NextRequest): NextResponse {
  if (isTooFast(request)) {
    return new NextResponse("Demasiadas solicitudes. Espera un minuto y vuelve a intentar.", {
      status: 429,
      headers: { "Retry-After": "60", "Content-Type": "text/plain; charset=utf-8" },
    });
  }
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const policy = contentSecurityPolicy(nonce, { dev: process.env.NODE_ENV === "development" });
  const headers = new Headers(request.headers);
  headers.set(HEADER, policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set(HEADER, policy);
  return response;
}

export const config = { matcher: ["/((?!api/|_next/static|_next/image|favicon.ico).*)"] };
