export type VehicleKind = "MOTORCYCLE" | "CAR" | "PICKUP" | "VAN" | "TRUCK";

export const VEHICLE_KIND_LABELS: Record<VehicleKind, string> = {
  MOTORCYCLE: "Moto",
  CAR: "Turismo",
  PICKUP: "Pick-up",
  VAN: "Panel",
  TRUCK: "Camión",
};

export const VEHICLE_KINDS = Object.keys(VEHICLE_KIND_LABELS) as VehicleKind[];

export const SPEED_LIMIT = { min: 20, max: 160, default: 80 } as const;

/** Uppercase with single spaces, so the same plate cannot be saved twice with different spelling. */
export const normalisePlate = (plate: string): string =>
  plate.trim().replace(/\s+/g, " ").toUpperCase();

/** No I, L, O, 0 or 1: the code is read off one screen and typed into another. */
export const PAIRING_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const PAIRING_CODE_LENGTH = 8;
/** Long enough to download and install the app over mobile data. */
export const PAIRING_MINUTES = 60;

/** `pick(max)` returns a random integer below `max`; the server passes a cryptographic one. */
export const makePairingCode = (pick: (max: number) => number): string =>
  Array.from(
    { length: PAIRING_CODE_LENGTH },
    () => PAIRING_ALPHABET[pick(PAIRING_ALPHABET.length)],
  ).join("");

export const normalisePairingCode = (typed: string): string =>
  typed.replace(/[\s-]/g, "").toUpperCase();

export const isPairingCode = (code: string): boolean =>
  code.length === PAIRING_CODE_LENGTH && [...code].every((char) => PAIRING_ALPHABET.includes(char));

export type DeviceStatus = "NONE" | "WAITING" | "PAIRED";

export const DEVICE_STATUS_LABELS: Record<DeviceStatus, string> = {
  NONE: "Sin dispositivo",
  WAITING: "Esperando vinculación",
  PAIRED: "Vinculado",
};

export function deviceStatus(
  device: { paired: boolean; pairingExpiresAt: number | null } | null,
  now: number,
): DeviceStatus {
  if (device?.paired) return "PAIRED";
  return (device?.pairingExpiresAt ?? 0) > now ? "WAITING" : "NONE";
}
