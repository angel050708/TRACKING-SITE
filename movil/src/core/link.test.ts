import { expect, it } from "vitest";
import { isPairingCode, normaliseCode, parseLink } from "./link";

const HOST = "sitio.hn";
const code = { code: "ABCD2345" };

it("reads the code from both kinds of link", () => {
  expect(parseLink("https://sitio.hn/rastreador#ABCD2345", HOST)).toEqual(code);
  expect(parseLink("https://sitio.hn/rastreador?sin-app=1#abcd-2345", HOST)).toEqual(code);
  expect(parseLink("trackingsite://rastreador/ABCD2345", HOST)).toEqual(code);
});

it("refuses links to another site, including lookalikes", () => {
  for (const host of ["otro.hn", "sitio.hn.otro.com", "sitio.hn@otro.com", "sitio.hn:8443"]) {
    expect(parseLink(`https://${host}/rastreador#ABCD2345`, HOST)).toEqual({
      problem: "otherSite",
    });
  }
  expect(parseLink("http://sitio.hn/rastreador#ABCD2345", HOST)).toBeNull();
});

it("only opens the app when there is no code, and says so when it is malformed", () => {
  expect(parseLink("https://sitio.hn/rastreador", HOST)).toBeNull();
  expect(parseLink("trackingsite://", HOST)).toBeNull();
  expect(parseLink("trackingsite://rastreador/ABC", HOST)).toEqual({ problem: "badCode" });
});

it("accepts a typed code with spaces, dashes or lowercase, never the ambiguous letters", () => {
  expect(normaliseCode(" abcd 23-45 ")).toBe("ABCD2345");
  expect(isPairingCode("ABCD2345")).toBe(true);
  for (const bad of [
    "ABCD234",
    "ABCD23456",
    "ABCD2340",
    "ABCD2341",
    "ABCDI345",
    "ABCDL345",
    "ABCDO345",
  ]) {
    expect(isPairingCode(bad)).toBe(false);
  }
});
