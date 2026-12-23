import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const url = "http://localhost/api/v1/app";

/** The environment is read once per module, so each case loads the routes again. */
async function load(env: Record<string, string>) {
  vi.resetModules();
  vi.stubEnv("DATABASE_URL", "postgresql://unused");
  for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
  return {
    app: await import("./route"),
    links: await import("@/app/.well-known/assetlinks.json/route"),
  };
}

describe("driver app download", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
  });

  it("serves the file with its size", async () => {
    const path = join(mkdtempSync(join(tmpdir(), "apk-")), "app.apk");
    writeFileSync(path, "contenido");
    const { app } = await load({ ANDROID_APK: path });

    const head = await app.HEAD();
    expect(head.status).toBe(200);
    expect(head.headers.get("content-length")).toBe("9");

    const response = await app.GET(new Request(url));
    expect(await response.text()).toBe("contenido");
  });

  it("answers 404 when there is no app", async () => {
    const { app, links } = await load({ ANDROID_APK: "/no/existe.apk" });
    expect((await app.HEAD()).status).toBe(404);
    expect((await app.GET(new Request(url))).status).toBe(404);
    expect(links.GET().status).toBe(404);
  });

  it("publishes the certificate of the app", async () => {
    const fingerprint = Array(32).fill("AB").join(":");
    const { links } = await load({ ANDROID_CERT_SHA256: fingerprint });
    const [statement] = await links.GET().json();
    expect(statement.target.sha256_cert_fingerprints).toEqual([fingerprint]);
  });
});
