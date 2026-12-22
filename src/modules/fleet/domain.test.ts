import { describe, expect, it } from "vitest";
import {
  makePairingCode,
  normalisePairingCode,
  normalisePlate,
  PAIRING_ALPHABET,
  isPairingCode,
  deviceStatus,
} from "./domain";

describe("normalisePlate", () => {
  it("uppercases and leaves single spaces", () => {
    expect(normalisePlate("  hab \t  1234 ")).toBe("HAB 1234");
  });
});

describe("pairing codes", () => {
  it("has eight characters from an alphabet without look-alikes", () => {
    let next = 0;
    const code = makePairingCode((max) => next++ % max);
    expect(code).toBe("ABCDEFGH");
    expect(PAIRING_ALPHABET).not.toMatch(/[ILO01]/);
    expect(isPairingCode(code)).toBe(true);
  });

  it("accepts what a person types", () => {
    expect(normalisePairingCode(" abcd-23 45 ")).toBe("ABCD2345");
  });

  it("rejects wrong length or ambiguous characters", () => {
    expect(isPairingCode("ABCD234")).toBe(false);
    expect(isPairingCode("ABCD234O")).toBe(false);
  });
});

describe("deviceStatus", () => {
  const none = { paired: false, pairingExpiresAt: null };

  it("is paired, waiting until the code expires, or none", () => {
    expect(deviceStatus({ paired: true, pairingExpiresAt: null }, 1000)).toBe("PAIRED");
    expect(deviceStatus({ ...none, pairingExpiresAt: 2000 }, 1000)).toBe("WAITING");
    expect(deviceStatus({ ...none, pairingExpiresAt: 1000 }, 1000)).toBe("NONE");
    expect(deviceStatus(null, 1000)).toBe("NONE");
  });
});
