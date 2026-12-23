// How the web page hands a pairing code to the Android app (docs/etapas/0.md).
import { isPairingCode, normalisePairingCode } from "@/modules/fleet/domain";

export const APP_DOWNLOAD_PATH = "/api/v1/app";
const APP_PACKAGE = "hn.trackingsite.conductor";
const MISSING_APP_PARAM = "sin-app";

export const isAndroid = (userAgent: string) => /android/i.test(userAgent);

/** The code in `#CÓDIGO`, or "" when the fragment is not a pairing code. */
export function codeFromHash(hash: string): string {
  const code = normalisePairingCode(hash.slice(1));
  return isPairingCode(code) ? code : "";
}

/** True on the page the browser falls back to when the app is not installed. */
export const isMissingApp = (search: string) =>
  new URLSearchParams(search).get(MISSING_APP_PARAM) === "1";

/** Opens the app with the code. It names the package so no other app can receive it. */
export function appIntentUrl(code: string, origin: string): string {
  const fallback = `${origin}/rastreador?${MISSING_APP_PARAM}=1#${code}`;
  return [
    `intent://rastreador/${code}#Intent`,
    "scheme=trackingsite",
    `package=${APP_PACKAGE}`,
    `S.browser_fallback_url=${encodeURIComponent(fallback)}`,
    "end",
  ].join(";");
}
