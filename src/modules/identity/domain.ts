export type Role = "ADMIN" | "OPERATOR" | "VIEWER";

export type Actor = { userId: string; name: string; email: string; role: Role };

export type Permission =
  | "fleet:read"
  | "contacts:read"
  | "fleet:write"
  | "geofences:write"
  | "alerts:acknowledge"
  | "account:write"
  | "users:write";

// Every role lists what it may do; whatever is missing here is denied.
const PERMISSIONS: Record<Role, readonly Permission[]> = {
  VIEWER: ["fleet:read"],
  OPERATOR: [
    "fleet:read",
    "contacts:read",
    "geofences:write",
    "alerts:acknowledge",
    "account:write",
  ],
  ADMIN: [
    "fleet:read",
    "contacts:read",
    "geofences:write",
    "alerts:acknowledge",
    "account:write",
    "fleet:write",
    "users:write",
  ],
};

export const can = (role: Role, permission: Permission): boolean =>
  PERMISSIONS[role]?.includes(permission) ?? false;

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: "Administrador",
  OPERATOR: "Operador",
  VIEWER: "Solo lectura",
};
