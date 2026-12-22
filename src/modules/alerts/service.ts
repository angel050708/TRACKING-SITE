import { z } from "zod";
import { publishFleetChanged } from "@/modules/tracking/live-bus";
import { getDb } from "@/platform/db";
import { parseInput } from "@/platform/validation";
import { parseAlertFilter, pendingUntil } from "./filters";

/** Acknowledging twice is harmless: the first person and time stay. */
export async function acknowledgeAlert(userId: string, input: unknown): Promise<void> {
  const { id } = parseInput(z.object({ id: z.uuid() }), input);
  const { count } = await getDb().alert.updateMany({
    where: { id, acknowledgedAt: null },
    data: { acknowledgedAt: new Date(), acknowledgedById: userId },
  });
  if (count > 0) await publishFleetChanged();
}

const allSchema = z.object({
  /** The URL parameters of the list, so the same filter applies. */
  params: z.record(z.string(), z.string()),
  until: z.number().int().positive(),
});

export async function acknowledgeAll(userId: string, input: unknown): Promise<number> {
  const { params, until } = parseInput(allSchema, input);
  const { count } = await getDb().alert.updateMany({
    where: pendingUntil(parseAlertFilter(params), until),
    data: { acknowledgedAt: new Date(), acknowledgedById: userId },
  });
  if (count > 0) await publishFleetChanged();
  return count;
}
