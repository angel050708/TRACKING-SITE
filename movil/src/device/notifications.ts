import * as Notifications from "expo-notifications";
import { read, write } from "./store";

const CHANNEL = "vigilancia";
const WATCHDOG = "vigilancia";
const REVOKED = "desvinculado";
const WATCHDOG_SECONDS = 10 * 60;
const REARM_EVERY_MS = 60_000;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/** Android 13 only shows its permission dialog once a channel exists. */
export async function createChannel(): Promise<void> {
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: "Avisos de la jornada",
    description: "Avisa si tu ubicación dejó de llegar durante la jornada.",
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 400, 200, 400],
  });
}

export async function requestNotifications(): Promise<void> {
  await createChannel();
  await Notifications.requestPermissionsAsync();
}

export const readPermission = () => Notifications.getPermissionsAsync();

/**
 * A notice ten minutes ahead that every location pushes back. If Android kills the app nobody pushes
 * it back, and the driver gets it. Scheduling under the same identifier replaces the previous one.
 */
export async function armWatchdog(): Promise<void> {
  const armedAt = read("watchdogArmedAt");
  const now = Date.now();
  if (armedAt !== null && now >= armedAt && now - armedAt < REARM_EVERY_MS) return;
  write({ watchdogArmedAt: now });
  await Notifications.scheduleNotificationAsync({
    identifier: WATCHDOG,
    content: {
      title: "Tu ubicación dejó de llegar",
      body: "Tu jornada sigue abierta. Toca aquí para continuarla.",
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: WATCHDOG_SECONDS,
      channelId: CHANNEL,
    },
  });
  await Notifications.dismissNotificationAsync(WATCHDOG);
}

export async function cancelWatchdog(): Promise<void> {
  write({ watchdogArmedAt: null });
  await Notifications.cancelScheduledNotificationAsync(WATCHDOG);
  await Notifications.dismissNotificationAsync(WATCHDOG);
}

export async function notifyRevoked(plate: string): Promise<void> {
  await createChannel();
  await Notifications.scheduleNotificationAsync({
    identifier: REVOKED,
    content: {
      title: "Este teléfono fue desvinculado",
      body: `La oficina ya no recibe la ubicación de ${plate}. Pide un código nuevo.`,
    },
    trigger: { channelId: CHANNEL },
  });
}
