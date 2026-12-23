// What the phone remembers between visits. Storage can be full or blocked; the page keeps working.
import { PAIRING_MINUTES } from "@/modules/fleet/domain";
import type { QueuedPosition } from "./queue";

export type Vehicle = { name: string; plate: string };
/** `token` is null once the office revokes it; the vehicle is kept to know whose points are queued. */
export type Link = { token: string | null; vehicle: Vehicle };

const LINK_KEY = "tracker:link";
const QUEUE_KEY = "tracker:queue";

function read<T>(key: string, fallback: T): T {
  try {
    const stored = localStorage.getItem(key);
    return stored ? (JSON.parse(stored) as T) : fallback;
  } catch {
    return fallback;
  }
}

/** False when it could not be saved. */
function write(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export const readLink = () => read<Link | null>(LINK_KEY, null);
export const writeLink = (link: Link) => write(LINK_KEY, link);
export const readQueue = () => read<QueuedPosition[]>(QUEUE_KEY, []);
export const writeQueue = (queue: QueuedPosition[]) => write(QUEUE_KEY, queue);

// Android may reload the tab while the app installs. Session storage keeps the code for that,
// in this tab only and no longer than the code lives.
const CODE_KEY = "tracker:code";
type PendingCode = { code: string; savedAt: number };

export function readPendingCode(): string {
  try {
    const stored = sessionStorage.getItem(CODE_KEY);
    if (!stored) return "";
    const { code, savedAt } = JSON.parse(stored) as PendingCode;
    return Date.now() - savedAt < PAIRING_MINUTES * 60_000 ? code : "";
  } catch {
    return "";
  }
}

export function writePendingCode(code: string): void {
  try {
    // Saving the same code again must not extend its life.
    if (readPendingCode() === code) return;
    sessionStorage.setItem(CODE_KEY, JSON.stringify({ code, savedAt: Date.now() }));
  } catch {
    // The page still has the code until it is reloaded.
  }
}

/** Forgets `code` once it no longer works; a mistyped one leaves the saved code alone. */
export function forgetPendingCode(code: string): void {
  try {
    if (readPendingCode() === code) sessionStorage.removeItem(CODE_KEY);
  } catch {
    // Nothing was saved.
  }
}
