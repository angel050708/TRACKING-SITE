// The only two calls to the server, always to the site this app was built for.
import Constants from "expo-constants";
import type { QueuedPosition } from "../core/queue";
import type { Vehicle } from "../core/status";
import { write } from "./store";

function readHost(): string {
  const host: unknown = Constants.expoConfig?.extra?.appHost;
  if (typeof host !== "string" || !host) throw new Error("APP_HOST is missing from app.config.ts");
  return host;
}

export const APP_HOST = readHost();

type Answer = { status: number; body: unknown };

let inFlight: { controller: AbortController; deadline: number } | null = null;

/**
 * With the screen off a JavaScript timer may never fire and React Native sets no network timeout, so
 * a stuck request would block every later one. Each batch of locations calls this to let it go.
 */
export function abortOverdue(): void {
  if (inFlight && Date.now() > inFlight.deadline) inFlight.controller.abort();
}

/** Null when there was no answer: no signal, or it took too long. */
async function post(
  path: string,
  body: unknown,
  timeoutMs: number,
  token?: string,
): Promise<Answer | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const request = { controller, deadline: Date.now() + timeoutMs };
  inFlight = request;
  try {
    const response = await fetch(`https://${APP_HOST}${path}`, {
      method: "POST",
      credentials: "omit",
      headers: {
        "Content-Type": "application/json",
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const answer = { status: response.status, body: await response.json().catch(() => null) };
    const serverTime = Date.parse(response.headers.get("date") ?? "");
    if (Number.isFinite(serverTime)) write({ clockSkewMs: serverTime - Date.now() });
    return answer;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    if (inFlight === request) inFlight = null;
  }
}

export async function postPositions(
  positions: QueuedPosition[],
  token: string,
  timeoutMs: number,
): Promise<number | null> {
  return (await post("/api/v1/positions", { positions }, timeoutMs, token))?.status ?? null;
}

export type PairAnswer =
  { token: string; vehicle: Vehicle } | { problem: "network" | "invalid" | "tooMany" | "server" };

export async function postPair(code: string): Promise<PairAnswer> {
  const answer = await post("/api/v1/pair", { code }, 20_000);
  if (!answer) return { problem: "network" };
  if (answer.status === 429) return { problem: "tooMany" };
  if (answer.status === 404 || answer.status === 400) return { problem: "invalid" };
  const body = answer.body as { token?: unknown; vehicle?: Partial<Vehicle> } | null;
  const { name, plate } = body?.vehicle ?? {};
  if (answer.status !== 200 || typeof body?.token !== "string" || !name || !plate) {
    return { problem: "server" };
  }
  return { token: body.token, vehicle: { name, plate } };
}
