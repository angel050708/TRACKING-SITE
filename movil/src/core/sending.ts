// When to send and how to empty the queue. Pure: the network and the database come in as functions.
import { batchSize, outcomeOf, type QueuedPosition } from "./queue";

const SEND_EVERY_MS = 10_000;
const FIRST_RETRY_MS = 15_000;
const LAST_RETRY_MS = 120_000;
export const REQUEST_MS = 10_000;
/** Less than this is not worth a request. */
const MIN_REQUEST_MS = 3_000;

export const retryDelay = (failures: number): number =>
  Math.min(LAST_RETRY_MS, FIRST_RETRY_MS * 2 ** (failures - 1));

/** Also due when the clock moved back; otherwise nothing would be sent until it catches up. */
export function isDue(now: number, lastAttemptAt: number | null, failures: number): boolean {
  if (lastAttemptAt === null || now < lastAttemptAt) return true;
  return now - lastAttemptAt >= (failures > 0 ? retryDelay(failures) : SEND_EVERY_MS);
}

export type FailureReason = "network" | "server";

export type Outbox = {
  now(): number;
  failures(): number;
  /** The oldest points first. */
  next(limit: number): QueuedPosition[];
  /** HTTP status, or null when there was no answer. */
  post(batch: QueuedPosition[], timeoutMs: number): Promise<number | null>;
  /** The server has answered for these points: they may be forgotten. */
  settled(batch: QueuedPosition[], outcome: "sent" | "rejected"): void;
  failed(reason: FailureReason): void;
  revoked(): Promise<void>;
};

/**
 * Sends batch after batch, in order, until the queue is empty, something fails or time runs out.
 * A refused batch is cut down until only the point at fault is dropped.
 */
export async function drain(outbox: Outbox, budgetMs: number): Promise<void> {
  const deadline = outbox.now() + budgetMs;
  let limit = Infinity;
  for (;;) {
    const left = deadline - outbox.now();
    if (left < MIN_REQUEST_MS) return;
    const batch = outbox.next(Math.min(limit, batchSize(outbox.failures())));
    if (batch.length === 0) return;

    const status = await outbox.post(batch, Math.min(left, REQUEST_MS));
    if (status === null) return outbox.failed("network");
    const outcome = outcomeOf(status);
    if (outcome === "revoked") return outbox.revoked();
    if (outcome === "retry") return outbox.failed("server");
    if (outcome === "rejected" && batch.length > 1) {
      limit = Math.ceil(batch.length / 8);
      continue;
    }
    if (outcome === "rejected") limit = Infinity;
    outbox.settled(batch, outcome);
  }
}
