export type Role = "ADMIN" | "OPERATOR";

export type Actor = { userId: string; name: string; email: string; role: Role };

export type Permission =
  "fleet:read" | "fleet:write" | "geofences:write" | "alerts:acknowledge" | "users:write";

const OPERATOR: readonly Permission[] = ["fleet:read", "geofences:write", "alerts:acknowledge"];
const ADMIN: readonly Permission[] = [...OPERATOR, "fleet:write", "users:write"];

export function can(role: Role, permission: Permission): boolean {
  return (role === "ADMIN" ? ADMIN : OPERATOR).includes(permission);
}

export const ROLE_LABELS: Record<Role, string> = { ADMIN: "Administrador", OPERATOR: "Operador" };
