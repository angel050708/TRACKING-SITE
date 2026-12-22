import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { listVehicleOptions } from "@/modules/fleet/queries";
import { vehicleSchema } from "@/modules/fleet/schemas";
import * as fleet from "@/modules/fleet/service";
import { hashToken } from "@/platform/auth/token";
import { getDb } from "@/platform/db";
import { resetDb } from "./reset";

const addVehicle = (plate: string, name = plate) =>
  fleet.createVehicle(
    vehicleSchema.parse({ name, plate, kind: "PICKUP", speedLimitKmh: "80", driverId: "" }),
  );

const deviceOf = (vehicleId: string) => getDb().device.findUnique({ where: { vehicleId } });

beforeEach(resetDb);
afterAll(() => getDb().$disconnect());

describe("vehicles", () => {
  it("treats differently typed plates as the same one", async () => {
    await addVehicle("hab  1234");
    await expect(addVehicle(" HAB 1234 ")).rejects.toMatchObject({ issues: [{ path: "plate" }] });
  });

  it("revokes the device on archive and hides the vehicle until restored", async () => {
    const id = await addVehicle("HAB 1");
    await fleet.issueHardwareToken(id);
    await fleet.archiveVehicle(id);

    expect(await deviceOf(id)).toMatchObject({ tokenHash: null, pairingCodeHash: null });
    expect(await listVehicleOptions()).toEqual([]);
    await expect(fleet.startPairing(id)).rejects.toMatchObject({ code: "CONFLICT" });

    await fleet.restoreVehicle(id);
    expect(await listVehicleOptions()).toHaveLength(1);
  });

  it("cannot be paired with a code issued before archiving", async () => {
    const id = await addVehicle("HAB 1");
    const { code } = await fleet.startPairing(id);
    await fleet.archiveVehicle(id);
    await expect(fleet.pairDevice(code, "direct")).rejects.toMatchObject({ code: "INVALID_CODE" });
  });
});

describe("devices", () => {
  it("stores only hashes and keeps one device per vehicle", async () => {
    const id = await addVehicle("HAB 1");
    const token = await fleet.issueHardwareToken(id);
    expect((await deviceOf(id))!.tokenHash).toBe(hashToken(token));

    const { code } = await fleet.startPairing(id);
    expect(await deviceOf(id)).toMatchObject({
      kind: "PHONE",
      tokenHash: null,
      pairingCodeHash: hashToken(code),
    });
    expect(await getDb().device.count()).toBe(1);
  });

  it("trades a code for a token once", async () => {
    const id = await addVehicle("HAB 1", "Reparto");
    const { code } = await fleet.startPairing(id);

    const pairing = await fleet.pairDevice(code.toLowerCase(), "direct");
    expect(pairing.vehicle).toEqual({ name: "Reparto", plate: "HAB 1" });
    expect((await deviceOf(id))!.tokenHash).toBe(hashToken(pairing.token));
    await expect(fleet.pairDevice(code, "direct")).rejects.toMatchObject({ code: "INVALID_CODE" });
  });

  it("gives the token to only one of two simultaneous requests", async () => {
    const id = await addVehicle("HAB 1");
    for (let round = 0; round < 5; round++) {
      const { code } = await fleet.startPairing(id);
      const results = await Promise.allSettled([
        fleet.pairDevice(code, "direct"),
        fleet.pairDevice(code, "direct"),
      ]);
      expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    }
  });

  it("refuses an expired code", async () => {
    const id = await addVehicle("HAB 1");
    const { code } = await fleet.startPairing(id);
    await getDb().device.update({
      where: { vehicleId: id },
      data: { pairingExpiresAt: new Date(Date.now() - 1000) },
    });
    await expect(fleet.pairDevice(code, "direct")).rejects.toMatchObject({ code: "INVALID_CODE" });
  });

  it("removes the token on revoke", async () => {
    const id = await addVehicle("HAB 1");
    await fleet.issueHardwareToken(id);
    await fleet.revokeDevice(id);
    expect(await deviceOf(id)).toMatchObject({ tokenHash: null, pairedAt: null });
  });

  it("limits failed codes by address, not the successful ones", async () => {
    const id = await addVehicle("HAB 1");
    const { code } = await fleet.startPairing(id);
    for (let i = 0; i < 9; i++) {
      await expect(fleet.pairDevice("ZZZZZZZZ", "10.0.0.1")).rejects.toMatchObject({
        code: "INVALID_CODE",
      });
    }
    await fleet.pairDevice(code, "10.0.0.1");
    await expect(fleet.pairDevice("ZZZZZZZZ", "10.0.0.1")).rejects.toMatchObject({
      code: "INVALID_CODE",
    });
    await expect(fleet.pairDevice("ZZZZZZZZ", "10.0.0.1")).rejects.toMatchObject({
      code: "TOO_MANY_ATTEMPTS",
    });
  });
});
