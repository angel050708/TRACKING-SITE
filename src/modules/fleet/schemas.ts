import { z } from "zod";
import { normalisePlate, SPEED_LIMIT, VEHICLE_KINDS } from "./domain";

const speedMessage = `El límite debe ser un número entero entre ${SPEED_LIMIT.min} y ${SPEED_LIMIT.max} km/h.`;

export const vehicleSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Escribe el nombre del vehículo.")
    .max(60, "El nombre puede tener hasta 60 caracteres."),
  plate: z
    .string()
    .transform(normalisePlate)
    .pipe(z.string().regex(/^[A-Z0-9 -]{2,12}$/, "Escribe la placa con letras y números.")),
  kind: z.enum(VEHICLE_KINDS, "Elige el tipo de vehículo."),
  speedLimitKmh: z.coerce
    .number(speedMessage)
    .int(speedMessage)
    .min(SPEED_LIMIT.min, speedMessage)
    .max(SPEED_LIMIT.max, speedMessage),
  /** The empty option of the select means "no driver". */
  driverId: z
    .union([z.literal(""), z.uuid()])
    .transform((id) => id || null)
    .default(null),
});

export const driverSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Escribe el nombre del conductor.")
    .max(80, "El nombre puede tener hasta 80 caracteres."),
  phone: z
    .string()
    .trim()
    .max(30, "El teléfono puede tener hasta 30 caracteres.")
    .transform((phone) => phone || null),
  active: z.boolean(),
});

export const idSchema = z.uuid();

export type VehicleInput = z.output<typeof vehicleSchema>;
export type DriverInput = z.output<typeof driverSchema>;
