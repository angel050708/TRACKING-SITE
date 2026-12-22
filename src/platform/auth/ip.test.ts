import { describe, expect, it } from "vitest";
import { canonicalIp, ipRateKey } from "./ip";

describe("canonicalIp", () => {
  it("::1 y 0:0::1 son la misma dirección", () => {
    expect(canonicalIp("::1")).toBe("::1");
    expect(canonicalIp("0:0::1")).toBe("::1");
    expect(canonicalIp("0000:0000:0000:0000:0000:0000:0000:0001")).toBe("::1");
  });

  it("deshace IPv4 mapeada en IPv6", () => {
    expect(canonicalIp("::ffff:1.2.3.4")).toBe("1.2.3.4");
    expect(canonicalIp("::FFFF:0102:0304")).toBe("1.2.3.4");
  });

  it("minúsculas y comprime el run de ceros más largo", () => {
    expect(canonicalIp("2001:DB8:0:0:1:0:0:1")).toBe("2001:db8::1:0:0:1");
  });

  it("deja IPv4 como está y rechaza lo que no es IP", () => {
    expect(canonicalIp("10.0.0.1")).toBe("10.0.0.1");
    expect(canonicalIp("no-es-ip")).toBeNull();
    expect(canonicalIp("999.1.1.1")).toBeNull();
    expect(canonicalIp("")).toBeNull();
  });
});

describe("ipRateKey", () => {
  it("IPv4 mapeada y IPv4 comparten clave", () => {
    expect(ipRateKey("::ffff:1.2.3.4")).toBe(ipRateKey("1.2.3.4"));
  });

  it("IPv6 se agrupa por /64", () => {
    const a = ipRateKey("2001:db8:1:2::1");
    expect(a).toBe(ipRateKey("2001:db8:1:2:ffff:ffff:ffff:ffff"));
    expect(a).not.toBe(ipRateKey("2001:db8:1:3::1"));
    expect(a).toBe("2001:db8:1:2::/64");
  });

  it("las formas equivalentes de ::1 comparten clave", () => {
    expect(ipRateKey("::1")).toBe(ipRateKey("0:0::1"));
  });
});
