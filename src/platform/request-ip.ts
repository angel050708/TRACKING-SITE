import { ipRateKey } from "./auth/ip";
import { getEnv } from "./env";

/**
 * Key that rate limits count by. X-Forwarded-For can be forged unless our own proxy writes it, so it is
 * used only with TRUST_PROXY=1, and then only its last hop.
 */
export function requestIpKey(headers: Headers): string {
  if (!getEnv().TRUST_PROXY) return "direct";
  const lastHop = headers.get("x-forwarded-for")?.split(",").at(-1)?.trim();
  try {
    return lastHop ? ipRateKey(lastHop) : "unknown";
  } catch {
    return "unknown";
  }
}
