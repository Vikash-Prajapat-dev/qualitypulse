import type { Role } from "@prisma/client";

// Who may do what. Every page, server action and API route checks one of these.
const permissions = {
  "departments.manage": ["ADMIN"],
  "incidentTypes.manage": ["ADMIN"],
  "users.manage": ["ADMIN"],
  "indicators.manage": ["ADMIN", "QUALITY"],
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof permissions;

export function can(role: Role, permission: Permission): boolean {
  return (permissions[permission] as readonly Role[]).includes(role);
}
