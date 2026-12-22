import { z } from "zod";

// Body of POST /api/v1/positions.

const time = z
  .union([z.number().int().positive().max(8.64e15), z.iso.datetime({ offset: true })])
  .transform((value) => (typeof value === "number" ? value : Date.parse(value)))
  // Whole seconds: repeats are ignored, so one device can never store more than one row per second.
  .transform((ms) => Math.floor(ms / 1000) * 1000);

const position = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  recordedAt: time,
  speedKmh: z.number().min(0).max(400).nullish(),
  heading: z
    .number()
    .min(0)
    .max(360)
    .transform((value) => Math.round(value) % 360)
    .nullish(),
  accuracyM: z.number().min(0).nullish(),
  battery: z.number().min(0).max(100).transform(Math.round).nullish(),
});

export const positionsSchema = z.object({ positions: z.array(position).min(1).max(500) });

export type IncomingPosition = z.output<typeof position>;
