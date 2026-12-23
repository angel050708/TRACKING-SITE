// Sends what is saved. One send at a time, whether the task or the interface asks for it.
import * as BackgroundTask from "expo-background-task";
import * as TaskManager from "expo-task-manager";
import { drain, isDue } from "../core/sending";
import { abortOverdue, postPositions } from "./api";
import { notifyRevoked } from "./notifications";
import { stopShift } from "./shift";
import { countPending, forgetPositions, nextPositions, read, write } from "./store";
import { deleteToken, readToken } from "./token";

export const RETRY_TASK = "envio-pendiente";

/** Android ends the job that runs the location task after 15 s. */
const TASK_BUDGET_MS = 12_000;

let busy: Promise<unknown> | null = null;

/** Runs `work` once nothing is being sent, and keeps anything from being sent meanwhile. */
export async function withSendingPaused<T>(work: () => Promise<T>): Promise<T> {
  while (busy) {
    abortOverdue();
    await busy.catch(() => undefined);
  }
  return hold(work);
}

function hold<T>(work: () => Promise<T>): Promise<T> {
  const job = work().finally(() => {
    busy = null;
  });
  busy = job;
  return job;
}

/** Sends if it is time to, or right away with `now`. Never throws: what fails stays saved. */
export async function flush({ now = false, budgetMs = TASK_BUDGET_MS } = {}): Promise<void> {
  abortOverdue();
  if (busy) {
    await busy.catch(() => undefined);
    return;
  }
  if (!read("linked") || countPending() === 0) return;
  if (!now && !isDue(Date.now(), read("lastAttemptAt"), read("failures"))) return;
  await hold(() => send(budgetMs)).catch(() => undefined);
}

async function send(budgetMs: number): Promise<void> {
  write({ lastAttemptAt: Date.now() });
  const token = await readToken();
  if (!token) return unlink();
  await drain(
    {
      now: Date.now,
      failures: () => read("failures"),
      next: nextPositions,
      post: (batch, timeoutMs) => postPositions(batch, token, timeoutMs),
      settled: (batch, outcome) =>
        forgetPositions(batch, {
          failures: 0,
          failureReason: null,
          rejected: outcome === "rejected",
          ...(outcome === "sent" && { lastSentAt: Date.now() }),
        }),
      failed: (failureReason) => write({ failures: read("failures") + 1, failureReason }),
      revoked: unlink,
    },
    budgetMs,
  );
}

/** The office no longer accepts this phone. The points stay in case it is paired to the same vehicle. */
async function unlink(): Promise<void> {
  // Together: an unpaired phone with an open shift would have no screen to end it.
  write({ linked: false, shiftStartedAt: null });
  await stopShift();
  await deleteToken();
  await notifyRevoked(read("vehicle")?.plate ?? "este vehículo");
}

/**
 * Keeps a system job registered while there is a shift or something left to send. Android runs it
 * only with internet, every 15 minutes or more, even if the app is closed.
 */
export async function syncRetryTask(): Promise<void> {
  const needed = read("shiftStartedAt") !== null || (read("linked") && countPending() > 0);
  const registered = await TaskManager.isTaskRegisteredAsync(RETRY_TASK);
  if (needed && !registered) {
    await BackgroundTask.registerTaskAsync(RETRY_TASK, { minimumInterval: 15 });
  } else if (!needed && registered) {
    await BackgroundTask.unregisterTaskAsync(RETRY_TASK);
  }
}
