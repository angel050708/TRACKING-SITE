import { z } from "zod";
import { getDb } from "@/platform/db";
import { ConflictError, NotFoundError, ValidationError } from "@/platform/errors";
import { parseInput } from "@/platform/validation";
import { areaProblem, GEOFENCE_LIMITS, roundPoint, type LngLat } from "./domain";

/** Every position is checked against all of them. */
const MAX_GEOFENCES = 200;

const point = z
  .tuple([z.number().min(-180).max(180), z.number().min(-85).max(85)])
  .transform((value) => roundPoint(value));

const areaSchema = z
  .discriminatedUnion("shape", [
    z.object({ shape: z.literal("CIRCLE"), center: point, radiusM: z.number() }),
    z.object({
      shape: z.literal("POLYGON"),
      ring: z.array(point).max(GEOFENCE_LIMITS.maxPoints, "Máximo 200 puntos."),
    }),
  ])
  .superRefine((area, context) => {
    const problem = areaProblem(area);
    if (problem) context.addIssue({ code: "custom", message: problem });
  });

const geofenceSchema = z
  .object({
    id: z.uuid().optional(),
    name: z
      .string()
      .trim()
      .min(1, "Escribe un nombre.")
      .max(GEOFENCE_LIMITS.nameMax, "Usa 60 caracteres o menos."),
    area: areaSchema,
    onEnter: z.boolean(),
    onExit: z.boolean(),
    wholeFleet: z.boolean(),
    vehicleIds: z.array(z.uuid()).max(2000),
  })
  .refine((input) => input.wholeFleet || input.vehicleIds.length > 0, {
    path: ["vehicleIds"],
    message: "Elige al menos un vehículo o marca toda la flota.",
  });

export type GeofenceInput = z.input<typeof geofenceSchema>;

function sameArea(
  row: { shape: string; points: unknown; radiusM: number | null },
  next: { shape: string; points: LngLat[]; radiusM: number | null },
): boolean {
  return (
    row.shape === next.shape &&
    row.radiusM === next.radiusM &&
    JSON.stringify(row.points) === JSON.stringify(next.points)
  );
}

/** Creates or updates a geofence and drops the presences that no longer mean anything. */
export async function saveGeofence(input: unknown): Promise<string> {
  const { id, area, wholeFleet, vehicleIds, ...fields } = parseInput(geofenceSchema, input);
  const ids = wholeFleet ? [] : [...new Set(vehicleIds)];
  const shape = {
    shape: area.shape,
    points: area.shape === "CIRCLE" ? [area.center] : area.ring,
    radiusM: area.shape === "CIRCLE" ? area.radiusM : null,
  };
  const data = { ...fields, ...shape };

  return getDb().$transaction(async (tx) => {
    if ((await tx.vehicle.count({ where: { id: { in: ids } } })) !== ids.length) {
      throw new ValidationError("unknown vehicle", [
        { path: "vehicleIds", message: "Un vehículo ya no existe. Recarga la página." },
      ]);
    }
    const links = ids.map((vehicleId) => ({ vehicleId }));
    if (!id) {
      if ((await tx.geofence.count()) >= MAX_GEOFENCES) {
        throw new ConflictError("too many geofences", {
          publicMessage: `Hay ${MAX_GEOFENCES} geocercas, el máximo. Borra alguna que ya no uses.`,
        });
      }
      const created = await tx.geofence.create({
        data: { ...data, vehicles: { create: links } },
      });
      return created.id;
    }

    const current = await tx.geofence.findUnique({ where: { id } });
    if (!current) throw new NotFoundError(`geofence ${id}`);
    await tx.geofence.update({
      where: { id },
      data: { ...data, vehicles: { deleteMany: {}, create: links } },
    });
    // A moved area would otherwise report vehicles entering or leaving without having moved.
    if (!sameArea(current, shape)) {
      await tx.geofencePresence.deleteMany({ where: { geofenceId: id } });
    } else if (ids.length > 0) {
      await tx.geofencePresence.deleteMany({
        where: { geofenceId: id, vehicleId: { notIn: ids } },
      });
    }
    return id;
  });
}

export async function setGeofenceActive(input: unknown): Promise<void> {
  const { id, active } = parseInput(z.object({ id: z.uuid(), active: z.boolean() }), input);
  const db = getDb();
  // Presences are not tracked while inactive, so they are stale by the time it is switched on again.
  const [updated] = await db.$transaction([
    db.geofence.updateMany({ where: { id }, data: { active } }),
    db.geofencePresence.deleteMany({ where: { geofenceId: id } }),
  ]);
  if (updated.count === 0) throw new NotFoundError(`geofence ${id}`);
}

/** Past alerts stay: the database only clears their link to the geofence. */
export async function deleteGeofence(input: unknown): Promise<void> {
  const { id } = parseInput(z.object({ id: z.uuid() }), input);
  await getDb().geofence.deleteMany({ where: { id } });
}
