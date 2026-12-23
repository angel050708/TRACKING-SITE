// The phone's permissions and settings: reading them, asking for them and opening the right screen.
import * as Battery from "expo-battery";
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as IntentLauncher from "expo-intent-launcher";
import * as Location from "expo-location";
import { Linking } from "react-native";
import { brandHelp } from "../core/brand";
import type { Facts } from "../core/status";
import { readPermission } from "./notifications";

export const help = brandHelp(Device.brand, Device.manufacturer);

export async function readFacts(): Promise<Facts> {
  const [location, background, locationOn, notifications, batteryRestricted, powerSaver] =
    await Promise.all([
      Location.getForegroundPermissionsAsync(),
      Location.getBackgroundPermissionsAsync(),
      Location.hasServicesEnabledAsync(),
      readPermission(),
      Battery.isBatteryOptimizationEnabledAsync(),
      Battery.isLowPowerModeEnabledAsync(),
    ]);
  return {
    location: !location.granted
      ? "none"
      : location.android?.accuracy === "fine"
        ? "precise"
        : "approximate",
    locationBlocked: !location.canAskAgain,
    locationOn,
    notifications: notifications.granted,
    notificationsBlocked: !notifications.canAskAgain,
    batteryRestricted,
    powerSaver,
    background: background.granted,
  };
}

export const openAppSettings = (): Promise<void> => Linking.openSettings();

const { ActivityAction } = IntentLauncher;

/** Some brands leave out a settings screen: the app's own settings always exist. */
async function openSettings(action: string, data?: string): Promise<void> {
  try {
    await IntentLauncher.startActivityAsync(action, data ? { data } : {});
  } catch {
    await openAppSettings();
  }
}

export const openClockSettings = () => openSettings(ActivityAction.DATE_SETTINGS);
export const openPowerSaverSettings = () => openSettings(ActivityAction.BATTERY_SAVER_SETTINGS);

/** Google's own dialog turns it on without leaving the app; where it does not work, the settings. */
export async function turnLocationOn(): Promise<void> {
  await Location.enableNetworkProviderAsync().catch(() =>
    openSettings(ActivityAction.LOCATION_SOURCE_SETTINGS),
  );
}

export const requestLocation = async (): Promise<void> => {
  await Location.requestForegroundPermissionsAsync();
};

/** From Android 11 this opens the settings screen with the option "Permitir todo el tiempo". */
export const requestBackgroundLocation = async (): Promise<void> => {
  await Location.requestBackgroundPermissionsAsync();
};

export async function requestNoBatterySaving(): Promise<void> {
  const packageName = Constants.expoConfig?.android?.package;
  try {
    await IntentLauncher.startActivityAsync(ActivityAction.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, {
      data: `package:${packageName}`,
    });
  } catch {
    await openSettings(ActivityAction.IGNORE_BATTERY_OPTIMIZATION_SETTINGS);
  }
}
