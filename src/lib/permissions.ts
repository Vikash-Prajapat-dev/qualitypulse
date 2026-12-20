import type { Role } from "@prisma/client";

// Who may do what. Every page, server action and API route checks one of these.
const permissions = {
  "departments.manage": ["ADMIN"],
  "incidentTypes.manage": ["ADMIN"],
  "users.manage": ["ADMIN"],
  "indicators.manage": ["ADMIN", "QUALITY"],
  "incidents.read": ["QUALITY", "HOD", "MANAGEMENT"],
  // A department head is limited further, to their own department's working stages.
  "incidents.update": ["QUALITY", "HOD"],
  "investigations.manage": ["QUALITY"],
  "actions.create": ["QUALITY"],
  // A department head is limited further, to marking their own actions done.
  "actions.update": ["QUALITY", "HOD"],
  "indicators.read": ["QUALITY", "ADMIN", "MANAGEMENT"],
  "reports.read": ["QUALITY", "MANAGEMENT"],
  "incidents.export": ["QUALITY", "ADMIN"],
  "audit.read": ["ADMIN"],
  "poster.print": ["ADMIN", "QUALITY"],
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof permissions;

export function can(role: Role, permission: Permission): boolean {
  return (permissions[permission] as readonly Role[]).includes(role);
}
