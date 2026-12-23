import { afterAll, beforeEach, describe, expect, it } from "vitest";
import * as identity from "@/modules/identity/service";
import { getDb } from "@/platform/db";
import { getEnv } from "@/platform/env";
import { resetDb } from "./reset";

const PASSWORD = "clave-de-prueba-1";

const addUser = (email: string, role: "ADMIN" | "OPERATOR" = "OPERATOR") =>
  identity.createUser({ name: email, email, role, password: PASSWORD });

const login = (email: string, password = PASSWORD, ipKey = "direct") =>
  identity.authenticate({ email, password }, ipKey);

const addSession = (userId: string, tokenHash: string) =>
  getDb().session.create({
    data: { userId, tokenHash, expiresAt: new Date(Date.now() + 60_000) },
  });

const sessionsOf = async (userId: string) =>
  (await getDb().session.findMany({ where: { userId } })).map((session) => session.tokenHash);

const activeAdmins = () => getDb().user.count({ where: { role: "ADMIN", active: true } });

beforeEach(resetDb);
afterAll(() => getDb().$disconnect());

describe("login", () => {
  it("accepts the right password whatever the case and spaces of the email", async () => {
    const id = await addUser("ana@example.com");
    await expect(login("  ANA@Example.com ")).resolves.toBe(id);
  });

  it("fails the same way for unknown email, wrong password and inactive user", async () => {
    await addUser("ana@example.com");
    const id = await addUser("beto@example.com");
    await getDb().user.update({ where: { id }, data: { active: false } });

    for (const [email, password] of [
      ["nadie@example.com", PASSWORD],
      ["ana@example.com", "otra-clave-larga"],
      ["beto@example.com", PASSWORD],
    ] as const) {
      await expect(login(email, password)).rejects.toMatchObject({ code: "INVALID_CREDENTIALS" });
    }
  });

  it("locks an email after 5 failures, even with the right password", async () => {
    await addUser("ana@example.com");
    for (let i = 0; i < 5; i++) await expect(login("ana@example.com", "mala")).rejects.toThrow();
    await expect(login("ana@example.com")).rejects.toMatchObject({ code: "TOO_MANY_ATTEMPTS" });
  });

  it("lets no more than 5 simultaneous guesses reach the password check", async () => {
    await addUser("ana@example.com");
    const results = await Promise.allSettled(
      Array.from({ length: 12 }, () => login("ana@example.com", "mala")),
    );
    const checked = results.filter(
      (r) => r.status === "rejected" && r.reason.code === "INVALID_CREDENTIALS",
    );
    expect(checked.length).toBeLessThanOrEqual(5);
  });

  it("forgets the failures of an email after a good login", async () => {
    await addUser("ana@example.com");
    for (let i = 0; i < 4; i++) await expect(login("ana@example.com", "mala")).rejects.toThrow();
    await login("ana@example.com");
    expect(await getDb().failedAttempt.count()).toBe(0);
  });

  it("locks an address after 30 failures, but never the shared key", async () => {
    await addUser("ana@example.com");
    await getDb().failedAttempt.createMany({
      data: Array.from({ length: 30 }, () => ({ key: "login:ip:10.0.0.1" })),
    });
    await expect(login("ana@example.com", PASSWORD, "10.0.0.1")).rejects.toMatchObject({
      code: "TOO_MANY_ATTEMPTS",
    });
    await getDb().failedAttempt.createMany({
      data: Array.from({ length: 30 }, () => ({ key: "login:ip:direct" })),
    });
    await expect(login("ana@example.com")).resolves.toBeTruthy();
  });
});

describe("users", () => {
  it("refuses a repeated email", async () => {
    await addUser("ana@example.com");
    await expect(addUser("ANA@example.com")).rejects.toMatchObject({
      issues: [{ path: "email" }],
    });
  });

  it("never removes, demotes or deactivates the last active administrator", async () => {
    const id = await addUser("jefa@example.com", "ADMIN");
    const base = { id, name: "Jefa", role: "ADMIN" as const, active: true };
    for (const change of [{ role: "OPERATOR" as const }, { active: false }]) {
      await expect(identity.updateUser({ ...base, ...change })).rejects.toMatchObject({
        code: "CONFLICT",
      });
    }
    expect(await activeAdmins()).toBe(1);
  });

  it("keeps one administrator when two requests demote each other at once", async () => {
    for (let round = 0; round < 5; round++) {
      await resetDb();
      const a = await addUser("a@example.com", "ADMIN");
      const b = await addUser("b@example.com", "ADMIN");
      const demote = (id: string) =>
        identity.updateUser({ id, name: "x", role: "OPERATOR", active: true });
      const results = await Promise.allSettled([demote(a), demote(b)]);
      expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
      expect(await activeAdmins()).toBe(1);
    }
  });

  it("ends the sessions on a role change, deactivation or password reset, not on a rename", async () => {
    await addUser("jefa@example.com", "ADMIN");
    const id = await addUser("ana@example.com");
    const base = { id, name: "Ana", role: "OPERATOR" as const, active: true };

    await addSession(id, "one");
    await identity.updateUser({ ...base, name: "Ana María" });
    expect(await sessionsOf(id)).toEqual(["one"]);

    await identity.updateUser({ ...base, role: "ADMIN" });
    expect(await sessionsOf(id)).toEqual([]);

    await addSession(id, "two");
    await identity.updateUser({ ...base, active: false });
    expect(await sessionsOf(id)).toEqual([]);

    await addSession(id, "three");
    await identity.resetPassword({ id, password: "otra-clave-larga" });
    expect(await sessionsOf(id)).toEqual([]);
  });

  it("changes the own password keeping only the current session", async () => {
    const id = await addUser("ana@example.com");
    await addSession(id, "current");
    await addSession(id, "other");
    const change = (current: string) =>
      identity.changeOwnPassword(id, { current, password: "otra-clave-larga" }, "current");

    await expect(change("equivocada")).rejects.toMatchObject({ issues: [{ path: "current" }] });
    await change(PASSWORD);
    expect(await sessionsOf(id)).toEqual(["current"]);
    await expect(login("ana@example.com", "otra-clave-larga")).resolves.toBe(id);
  });
});

describe("public demo", () => {
  const withDemo = async (on: boolean, body: () => Promise<void>) => {
    const env = getEnv();
    const before = env.DEMO_MODE;
    env.DEMO_MODE = on;
    try {
      await body();
    } finally {
      env.DEMO_MODE = before;
    }
  };

  it("is closed unless the site turns it on", () =>
    withDemo(false, async () => {
      await expect(identity.enterDemo("direct")).rejects.toThrow("demo mode is off");
      expect(await getDb().user.count()).toBe(0);
    }));

  it("always enters with one read-only account that has no usable password", () =>
    withDemo(true, async () => {
      const id = await identity.enterDemo("direct");
      await getDb().user.update({ where: { id }, data: { role: "ADMIN" } });
      expect(await identity.enterDemo("direct")).toBe(id);
      const user = await getDb().user.findUniqueOrThrow({ where: { id } });
      expect(user.role).toBe("VIEWER");
      for (const password of ["-", ""]) {
        await expect(
          identity.authenticate({ email: user.email, password }, "direct"),
        ).rejects.toThrow("invalid credentials");
      }
    }));

  it("limits how many times one address can enter", () =>
    withDemo(true, async () => {
      for (let i = 0; i < 20; i++) await identity.enterDemo("203.0.113.9");
      await expect(identity.enterDemo("203.0.113.9")).rejects.toThrow("rate limited");
      await identity.enterDemo("203.0.113.10");
    }));
});
