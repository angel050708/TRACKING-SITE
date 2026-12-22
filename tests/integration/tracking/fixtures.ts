import { hashToken } from "@/platform/auth/token";
import { getDb } from "@/platform/db";

export async function createVehicle(plate: string, token: string | null = `token-${plate}`) {
  return getDb().vehicle.create({
    data: {
      name: `Vehículo ${plate}`,
      plate,
      kind: "PICKUP",
      speedLimitKmh: 60,
      device: { create: { kind: "PHONE", tokenHash: token && hashToken(token) } },
    },
  });
}

export const METRE = 1 / 107_850;

export const point = (recordedAt: number, metres = 0, speedKmh = 36) => ({
  recordedAt,
  lat: 14.08,
  lng: -87.2 + metres * METRE,
  speedKmh,
});
