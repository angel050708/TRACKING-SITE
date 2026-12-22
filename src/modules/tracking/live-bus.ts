import { getDb } from "@/platform/db";
import type { LiveEvent } from "./types";

export const LIVE_CHANNEL = "live";

/** What travels between processes; `fleet` asks every open stream to send a fresh snapshot. */
export type LiveMessage = Exclude<LiveEvent, { type: "snapshot" }> | { type: "fleet" };

export async function publishLive(message: LiveMessage): Promise<void> {
  await getDb().$executeRaw`SELECT pg_notify(${LIVE_CHANNEL}, ${JSON.stringify(message)})`;
}

/** Call after changing vehicles, drivers, devices or acknowledging alerts. */
export const publishFleetChanged = (): Promise<void> => publishLive({ type: "fleet" });
