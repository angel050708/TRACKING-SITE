// What the phone remembers between visits. Storage can be full or blocked; the page keeps working.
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
