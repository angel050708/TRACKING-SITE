import { describe, expect, it } from "vitest";
import {
  headlineOf,
  interruptedSince,
  nextStep,
  noticesOf,
  type Facts,
  type Snapshot,
} from "./status";

const NOW = 1_800_000_000_000;

const ready: Facts = {
  location: "precise",
  locationBlocked: false,
  locationOn: true,
  notifications: true,
  notificationsBlocked: false,
  batteryRestricted: false,
  powerSaver: false,
  background: true,
};

const onShift: Snapshot = {
  vehicle: { name: "Camión 1", plate: "HAA 1234" },
  linked: true,
  consentAt: NOW - 1_000_000,
  answered: ["brandHelp"],
  shiftStartedAt: NOW - 600_000,
  lastFix: { at: NOW - 5_000, speedKmh: 42 },
  lastSentAt: NOW - 8_000,
  pending: 2,
  failures: 0,
  failureReason: null,
  rejected: false,
  clockSkewMs: 300,
};

describe("headlineOf", () => {
  const kind = (state: Partial<Snapshot>, facts: Partial<Facts> = {}) =>
    headlineOf({ ...onShift, ...state }, { ...ready, ...facts }, NOW).kind;

  it("tells apart moving, still and no shift", () => {
    expect(kind({})).toBe("moving");
    expect(kind({ lastFix: { at: NOW, speedKmh: 0 } })).toBe("still");
    expect(kind({ shiftStartedAt: null })).toBe("off");
  });

  it("says there is no GPS when it is off, not allowed or silent for a minute", () => {
    expect(kind({}, { locationOn: false })).toBe("noGps");
    expect(kind({}, { location: "none" })).toBe("noGps");
    expect(kind({ lastFix: { at: NOW - 61_000, speedKmh: 42 } })).toBe("noGps");
  });

  it("gives a shift that has just started a minute to find the GPS", () => {
    expect(kind({ lastFix: null, shiftStartedAt: NOW - 20_000 })).toBe("still");
    expect(kind({ lastFix: null, shiftStartedAt: NOW - 61_000 })).toBe("noGps");
  });

  it("tells a missing connection from an office that does not answer", () => {
    const failing = { ...onShift, failures: 1 };
    expect(headlineOf({ ...failing, failureReason: "network" }, ready, NOW).text).toBe(
      "Sin internet, guardando",
    );
    expect(headlineOf({ ...failing, failureReason: "server" }, ready, NOW).text).toBe(
      "La oficina no responde, guardando",
    );
  });
});

describe("noticesOf", () => {
  it("is empty when nothing is wrong", () => {
    expect(noticesOf(onShift, ready)).toEqual([]);
  });

  it("puts what stops the tracking first", () => {
    const facts: Facts = {
      ...ready,
      notifications: false,
      batteryRestricted: true,
      locationOn: false,
    };
    expect(noticesOf(onShift, facts)).toEqual(["locationOff", "battery", "notifications"]);
  });

  it("explains a rejected batch by the clock when the clock is wrong", () => {
    expect(noticesOf({ ...onShift, rejected: true }, ready)).toEqual(["rejected"]);
    expect(noticesOf({ ...onShift, rejected: true, clockSkewMs: -400_000 }, ready)).toEqual([
      "clock",
    ]);
  });
});

describe("nextStep", () => {
  const fresh: Snapshot = { ...onShift, consentAt: null, answered: [], shiftStartedAt: null };
  const nothing: Facts = {
    ...ready,
    location: "none",
    notifications: false,
    batteryRestricted: true,
    background: false,
  };

  it("asks for consent before any permission", () => {
    expect(nextStep(fresh, nothing)).toBe("consent");
    expect(nextStep({ ...fresh, consentAt: NOW }, nothing)).toBe("location");
  });

  it("does not accept an approximate location", () => {
    const facts: Facts = { ...ready, location: "approximate" };
    expect(nextStep({ ...onShift, answered: ["location", "brandHelp"] }, facts)).toBe("location");
  });

  it("asks each optional thing once and ends with the brand help", () => {
    const state = { ...fresh, consentAt: NOW };
    const facts: Facts = { ...nothing, location: "precise" };
    expect(nextStep(state, facts)).toBe("notifications");
    expect(nextStep({ ...state, answered: ["notifications"] }, facts)).toBe("battery");
    expect(nextStep({ ...state, answered: ["notifications", "battery"] }, facts)).toBe(
      "background",
    );
    expect(nextStep(state, ready)).toBe("brandHelp");
    expect(nextStep({ ...state, answered: ["brandHelp"] }, ready)).toBeNull();
  });
});

describe("interruptedSince", () => {
  it("notices a shift that went without a location for two minutes", () => {
    const at = NOW - 120_000;
    expect(interruptedSince({ ...onShift, lastFix: { at, speedKmh: 0 } }, NOW)).toBe(at);
    expect(interruptedSince({ ...onShift, lastFix: null }, NOW)).toBe(onShift.shiftStartedAt);
  });

  it("stays quiet while the shift works or when there is none", () => {
    expect(interruptedSince(onShift, NOW)).toBeNull();
    expect(interruptedSince({ ...onShift, shiftStartedAt: null, lastFix: null }, NOW)).toBeNull();
  });
});
