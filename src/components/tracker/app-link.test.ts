import { describe, expect, it } from "vitest";
import { appIntentUrl, codeFromHash, isAndroid, isMissingApp } from "./app-link";

describe("app link", () => {
  it("tells Android phones apart from iPhones and computers", () => {
    expect(isAndroid("Mozilla/5.0 (Linux; Android 10; K) Chrome/140.0 Mobile")).toBe(true);
    expect(isAndroid("Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X)")).toBe(false);
    expect(isAndroid("Mozilla/5.0 (Windows NT 10.0; Win64; x64)")).toBe(false);
  });

  it("reads only a well formed code from the fragment", () => {
    expect(codeFromHash("#abcd-2345")).toBe("ABCD2345");
    expect(codeFromHash("")).toBe("");
    expect(codeFromHash("#ABC")).toBe("");
    expect(codeFromHash("#ABCD234;end")).toBe("");
  });

  it("builds the intent of the contract", () => {
    expect(appIntentUrl("ABCD2345", "https://sitio.hn")).toBe(
      "intent://rastreador/ABCD2345#Intent;scheme=trackingsite;package=hn.trackingsite.conductor;" +
        "S.browser_fallback_url=https%3A%2F%2Fsitio.hn%2Frastreador%3Fsin-app%3D1%23ABCD2345;end",
    );
  });

  it("knows when the browser came back without the app", () => {
    expect(isMissingApp("?sin-app=1")).toBe(true);
    expect(isMissingApp("")).toBe(false);
  });
});
