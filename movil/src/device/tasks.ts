// What Android runs without a screen. index.ts imports this file before anything else: the tasks must
// exist as soon as the JavaScript loads, because after a restart there may be no interface at all.
import * as BackgroundTask from "expo-background-task";
import * as Battery from "expo-battery";
import type { LocationObject } from "expo-location";
import * as TaskManager from "expo-task-manager";
import { interruptedSince } from "../core/status";
import { armWatchdog } from "./notifications";
import { flush, RETRY_TASK, syncRetryTask } from "./outbox";
import { LOCATION_TASK, recordFixes, stopShift } from "./shift";
import { read, readSnapshot } from "./store";

/** Undefined when Android does not know it, which it reports as -1. */
async function batteryPercent(): Promise<number | undefined> {
  const level = await Battery.getBatteryLevelAsync().catch(() => -1);
  return level < 0 ? undefined : level * 100;
}

TaskManager.defineTask<{ locations?: LocationObject[] }>(LOCATION_TASK, async ({ data }) => {
  if (read("shiftStartedAt") === null) {
    await stopShift(); // the service outlived its shift
    return;
  }
  if (!data?.locations?.length) return;
  // Without its service Android hands out a location now and then: those must not silence the notice.
  const isSteady = interruptedSince(readSnapshot(), Date.now()) === null;
  recordFixes(data.locations, await batteryPercent());
  if (isSteady && read("shiftStartedAt") !== null) await armWatchdog().catch(() => undefined);
  await flush();
});

TaskManager.defineTask(RETRY_TASK, async () => {
  await flush({ now: true, budgetMs: 60_000 });
  await syncRetryTask();
  return BackgroundTask.BackgroundTaskResult.Success;
});
