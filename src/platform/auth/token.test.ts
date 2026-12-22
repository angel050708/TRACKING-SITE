import { describe, expect, it } from "vitest";
import { generateToken, hashToken } from "./token";

describe("token", () => {
  it("genera 256 bits aleatorios en base64url", () => {
    const token = generateToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(generateToken()).not.toBe(token);
  });

  it("hashToken es SHA-256 hex determinista y no contiene el token", () => {
    const token = generateToken();
    expect(hashToken(token)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken(token)).toBe(hashToken(token));
    expect(hashToken(token)).not.toContain(token);
  });
});
