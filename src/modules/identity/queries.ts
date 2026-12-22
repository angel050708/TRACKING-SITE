import { getDb } from "@/platform/db";
import type { Role } from "./domain";

export type UserRow = { id: string; name: string; email: string; role: Role; active: boolean };

export function listUsers(): Promise<UserRow[]> {
  return getDb().user.findMany({
    select: { id: true, name: true, email: true, role: true, active: true },
    orderBy: [{ active: "desc" }, { name: "asc" }],
  });
}
