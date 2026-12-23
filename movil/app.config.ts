import type { ExpoConfig } from "expo/config";

// The app talks only to this site and opens only its links. No protocol and no path.
const APP_HOST = process.env.APP_HOST || "tracking-prueba.207-244-239-52.sslip.io";
const VERSION = process.env.APP_VERSION || "0.1.0";
/** Android only installs an update over a lower number: raise it with every APK that is handed out. */
const VERSION_CODE = Number(process.env.APP_VERSION_CODE || 1);

if (!/^[a-z0-9.-]+$/i.test(APP_HOST)) throw new Error(`APP_HOST no es un dominio: ${APP_HOST}`);
if (!Number.isInteger(VERSION_CODE) || VERSION_CODE < 1) {
  throw new Error("APP_VERSION_CODE debe ser un entero desde 1");
}

const barlow = (weight: 500 | 700) => {
  const name = weight === 500 ? "500Medium" : "700Bold";
  return {
    path: `./node_modules/@expo-google-fonts/barlow/${name}/Barlow_${name}.ttf`,
    weight,
  };
};

const config: ExpoConfig = {
  name: "Tracking Conductor",
  slug: "tracking-conductor",
  scheme: "trackingsite",
  version: VERSION,
  platforms: ["android"],
  orientation: "portrait",
  icon: "./assets/icon.png",
  extra: { appHost: APP_HOST },
  android: {
    package: "hn.trackingsite.conductor",
    versionCode: VERSION_CODE,
    allowBackup: false,
    adaptiveIcon: {
      foregroundImage: "./assets/icon-foreground.png",
      monochromeImage: "./assets/icon-monochrome.png",
      backgroundColor: "#2A3036",
    },
    intentFilters: [
      {
        action: "VIEW",
        autoVerify: true,
        data: [{ scheme: "https", host: APP_HOST, pathPrefix: "/rastreador" }],
        category: ["BROWSABLE", "DEFAULT"],
      },
    ],
    permissions: [
      "android.permission.ACCESS_FINE_LOCATION",
      "android.permission.ACCESS_COARSE_LOCATION",
      "android.permission.ACCESS_BACKGROUND_LOCATION",
      "android.permission.FOREGROUND_SERVICE",
      "android.permission.FOREGROUND_SERVICE_LOCATION",
      "android.permission.POST_NOTIFICATIONS",
      "android.permission.RECEIVE_BOOT_COMPLETED",
      "android.permission.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS",
      "android.permission.WAKE_LOCK",
    ],
    // Added by React Native or by a library for things this app does not do.
    blockedPermissions: [
      "android.permission.READ_EXTERNAL_STORAGE",
      "android.permission.WRITE_EXTERNAL_STORAGE",
      "android.permission.SYSTEM_ALERT_WINDOW",
      "android.permission.USE_BIOMETRIC",
      "android.permission.USE_FINGERPRINT",
      "android.permission.ACTIVITY_RECOGNITION",
      "com.google.android.c2dm.permission.RECEIVE",
      "com.google.android.finsky.permission.BIND_GET_INSTALL_REFERRER_SERVICE",
    ],
  },
  plugins: [
    [
      "expo-location",
      { isAndroidBackgroundLocationEnabled: true, isAndroidForegroundServiceEnabled: true },
    ],
    ["expo-notifications", { icon: "./assets/notification.png", color: "#1B4F9C" }],
    [
      "expo-splash-screen",
      { image: "./assets/splash.png", imageWidth: 180, backgroundColor: "#EDEFF1" },
    ],
    [
      "expo-font",
      {
        android: {
          fonts: [
            { fontFamily: "Barlow", fontDefinitions: [barlow(500), barlow(700)] },
            {
              fontFamily: "Barlow Condensed",
              fontDefinitions: [
                {
                  path: "./node_modules/@expo-google-fonts/barlow-condensed/700Bold/BarlowCondensed_700Bold.ttf",
                  weight: 700,
                },
              ],
            },
          ],
        },
      },
    ],
    "expo-background-task",
    "expo-secure-store",
    "expo-sqlite",
  ],
};

export default config;
