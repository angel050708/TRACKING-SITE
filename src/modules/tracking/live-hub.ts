import { Client } from "pg";
import { countPendingAlerts } from "@/modules/alerts/queries";
import { getDb } from "@/platform/db";
import { getEnv } from "@/platform/env";
import { LIVE_CHANNEL, type LiveMessage } from "./live-bus";
import { getLiveFleet } from "./queries";
import type { LiveEvent } from "./types";

// One LISTEN connection per process, shared by every open stream.

const MAX_RETRY_MS = 30_000;
const COALESCE_MS = 200;

type Subscriber = {
  send: (event: LiveEvent) => void;
  /** Events held until the first snapshot has gone out; null afterwards. */
  held: LiveEvent[] | null;
};

type Hub = {
  subscribers: Set<Subscriber>;
  listening: Promise<void> | null;
  retryMs: number;
  refreshing: boolean;
  stale: boolean;
};

const holder = globalThis as unknown as { liveHub?: Hub };
const hub = (holder.liveHub ??= {
  subscribers: new Set(),
  listening: null,
  retryMs: 1_000,
  refreshing: false,
  stale: false,
});

/** Signing out, a password change or deactivation deletes the session. */
export const isSessionOpen = async (tokenHash: string): Promise<boolean> =>
  (await getDb().session.count({ where: { tokenHash, expiresAt: { gt: new Date() } } })) > 0;

async function snapshot(): Promise<LiveEvent> {
  const [vehicles, pendingAlerts] = await Promise.all([getLiveFleet(), countPendingAlerts()]);
  return { type: "snapshot", vehicles, pendingAlerts };
}

function broadcast(event: LiveEvent): void {
  for (const subscriber of hub.subscribers) {
    if (subscriber.held) subscriber.held.push(event);
    else subscriber.send(event);
  }
}

/** One snapshot for everybody; requests that arrive meanwhile are folded into one more. */
async function refreshAll(): Promise<void> {
  hub.stale = true;
  if (hub.refreshing) return;
  hub.refreshing = true;
  try {
    while (hub.stale) {
      await new Promise((resolve) => setTimeout(resolve, COALESCE_MS));
      hub.stale = false;
      if (hub.subscribers.size > 0) broadcast(await snapshot());
    }
  } catch (error) {
    console.error("live snapshot failed", error);
  } finally {
    hub.refreshing = false;
  }
}

function receive(payload: string): void {
  const message = JSON.parse(payload) as LiveMessage;
  if (message.type === "fleet") void refreshAll();
  else broadcast(message);
}

async function connect(): Promise<void> {
  const client = new Client({ connectionString: getEnv().DATABASE_URL });
  let lost = false;
  const onLost = () => {
    if (lost) return;
    lost = true;
    hub.listening = null;
    client.end().catch(() => {});
    scheduleReconnect();
  };
  client.on("error", onLost);
  client.on("end", onLost);
  client.on("notification", (notification) => receive(notification.payload!));
  await client.connect();
  await client.query(`LISTEN ${LIVE_CHANNEL}`);
  hub.retryMs = 1_000;
}

function listen(): Promise<void> {
  hub.listening ??= connect().catch((error) => {
    hub.listening = null;
    throw error;
  });
  return hub.listening;
}

/** Messages were lost while disconnected, so every stream needs a new snapshot. */
function scheduleReconnect(): void {
  setTimeout(() => {
    listen().then(refreshAll, (error) => {
      console.error("live listener reconnect failed", error);
      scheduleReconnect();
    });
  }, hub.retryMs).unref();
  hub.retryMs = Math.min(hub.retryMs * 2, MAX_RETRY_MS);
}

/** Sends a snapshot and then every change. Returns the function that unsubscribes. */
export async function subscribe(send: Subscriber["send"]): Promise<() => void> {
  await listen();
  const subscriber: Subscriber = { send, held: [] };
  hub.subscribers.add(subscriber);
  const unsubscribe = () => void hub.subscribers.delete(subscriber);
  try {
    send(await snapshot());
    subscriber.held!.forEach(send);
    subscriber.held = null;
  } catch (error) {
    unsubscribe();
    throw error;
  }
  return unsubscribe;
}
