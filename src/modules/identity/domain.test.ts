import { describe, expect, it } from "vitest";
import { can, type Permission, type Role } from "./domain";

const WRITES: Permission[] = [
  "fleet:write",
  "geofences:write",
  "alerts:acknowledge",
  "account:write",
  "users:write",
];

describe("can", () => {
  it("lets a viewer look and nothing else", () => {
    expect(can("VIEWER", "fleet:read")).toBe(true);
    expect(can("VIEWER", "contacts:read")).toBe(false);
    for (const permission of WRITES) expect(can("VIEWER", permission)).toBe(false);
  });

  it("keeps fleet and user management for administrators", () => {
    expect(can("OPERATOR", "fleet:write")).toBe(false);
    expect(can("OPERATOR", "users:write")).toBe(false);
    for (const permission of WRITES) expect(can("ADMIN", permission)).toBe(true);
  });

  it("denies a role it does not know", () => {
    expect(can("OTHER" as Role, "fleet:read")).toBe(false);
  });
});
