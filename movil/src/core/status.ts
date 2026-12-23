// What the driver sees and what is missing, worked out from the saved state and the phone's settings. Pure.
import { MOVING_FROM_KMH } from "./queue";
import type { FailureReason } from "./sending";

const NO_FIX_MS = 60_000;
const INTERRUPTED_MS = 2 * 60_000;
const CLOCK_WRONG_MS = 2 * 60_000;

export type Vehicle = { name: string; plate: string };

export const SETUP_STEPS = [
  "consent",
  "location",
  "notifications",
  "battery",
  "background",
  "brandHelp",
] as const;
export type SetupStep = (typeof SETUP_STEPS)[number];

/** What the app keeps in SQLite, so the task without a screen and the interface see the same. */
export type Snapshot = {
  vehicle: Vehicle | null;
  /** False when the office revoked this phone: the vehicle is still known, the token is gone. */
  linked: boolean;
  consentAt: number | null;
  /** Optional steps the driver has already answered. */
  answered: SetupStep[];
  shiftStartedAt: number | null;
  /** `at` is when it arrived, by the phone's clock. */
  lastFix: { at: number; speedKmh: number | null } | null;
  lastSentAt: number | null;
  pending: number;
  failures: number;
  failureReason: FailureReason | null;
  rejected: boolean;
  /** Server clock minus phone clock. */
  clockSkewMs: number;
};

/** The phone's settings, read again and again because the driver can change them at any time. */
export type Facts = {
  location: "precise" | "approximate" | "none";
  /** Denied for good: Android no longer shows its dialog and only the settings can change it. */
  locationBlocked: boolean;
  locationOn: boolean;
  notifications: boolean;
  notificationsBlocked: boolean;
  batteryRestricted: boolean;
  powerSaver: boolean;
  background: boolean;
};

export type Headline = {
  kind: "off" | "moving" | "still" | "noGps" | "saving";
  text: string;
};

export function headlineOf(state: Snapshot, facts: Facts, now: number): Headline {
  if (state.shiftStartedAt === null) return { kind: "off", text: "Sin jornada" };
  const silentFor = now - (state.lastFix?.at ?? state.shiftStartedAt);
  if (facts.location === "none" || !facts.locationOn || silentFor > NO_FIX_MS) {
    return { kind: "noGps", text: "Sin GPS" };
  }
  if (state.failures > 0 && state.pending > 0) {
    const text =
      state.failureReason === "server"
        ? "La oficina no responde, guardando"
        : "Sin internet, guardando";
    return { kind: "saving", text };
  }
  const moving = (state.lastFix?.speedKmh ?? 0) >= MOVING_FROM_KMH;
  return { kind: moving ? "moving" : "still", text: "Jornada activa" };
}

export type NoticeKind =
  | "location"
  | "approximate"
  | "locationOff"
  | "clock"
  | "rejected"
  | "battery"
  | "powerSaver"
  | "notifications";

/** Only what is wrong, the most serious first. */
export function noticesOf(state: Snapshot, facts: Facts): NoticeKind[] {
  const clockIsWrong = Math.abs(state.clockSkewMs) > CLOCK_WRONG_MS;
  const wrong: [NoticeKind, boolean][] = [
    ["location", facts.location === "none"],
    ["approximate", facts.location === "approximate"],
    ["locationOff", !facts.locationOn],
    ["clock", clockIsWrong],
    ["rejected", state.rejected && !clockIsWrong],
    ["battery", facts.batteryRestricted],
    ["powerSaver", facts.powerSaver],
    ["notifications", !facts.notifications],
  ];
  return wrong.filter(([, applies]) => applies).map(([kind]) => kind);
}

/** The next thing to ask before the first shift, or null. The optional ones are asked only once. */
export function nextStep(state: Snapshot, facts: Facts): SetupStep | null {
  const missing: Record<SetupStep, boolean> = {
    consent: state.consentAt === null,
    location: facts.location !== "precise",
    notifications: !facts.notifications && !state.answered.includes("notifications"),
    battery: facts.batteryRestricted && !state.answered.includes("battery"),
    background: !facts.background && !state.answered.includes("background"),
    brandHelp: !state.answered.includes("brandHelp"),
  };
  return SETUP_STEPS.find((step) => missing[step]) ?? null;
}

/** Since when an active shift went without a location, if it was long enough to tell the driver. */
export function interruptedSince(state: Snapshot, now: number): number | null {
  if (state.shiftStartedAt === null) return null;
  const last = state.lastFix?.at ?? state.shiftStartedAt;
  return now - last >= INTERRUPTED_MS ? last : null;
}
