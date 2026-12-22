import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "./password";

describe("hashPassword / verifyPassword", () => {
  it("usa Argon2id con 64 MiB, 3 iteraciones y paralelismo 1", async () => {
    const hash = await hashPassword("una contraseña larga y buena");
    expect(hash).toMatch(/^\$argon2id\$v=19\$m=65536,t=3,p=1\$/);
  });

  it("verifica la correcta y rechaza la incorrecta", async () => {
    const hash = await hashPassword("una contraseña larga y buena");
    expect(await verifyPassword(hash, "una contraseña larga y buena")).toBe(true);
    expect(await verifyPassword(hash, "otra contraseña distinta")).toBe(false);
  });

  it("sin hash (usuario inexistente) verifica contra uno ficticio y devuelve false", async () => {
    expect(await verifyPassword(null, "lo que sea que escriba")).toBe(false);
  });
});
