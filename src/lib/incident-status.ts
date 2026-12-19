import type { ActionStatus, IncidentStatus, Role } from "@prisma/client";

// The only place that decides how an incident moves. Unit tested.
export const STATUSES = [
  "NEW",
  "TRIAGED",
  "INVESTIGATING",
  "ACTION_PENDING",
  "VERIFYING",
  "CLOSED",
] as const satisfies readonly IncidentStatus[];

// The forward step first, then any step back.
const moves: Record<IncidentStatus, IncidentStatus[]> = {
  NEW: ["TRIAGED"],
  TRIAGED: ["INVESTIGATING"],
  INVESTIGATING: ["ACTION_PENDING"],
  ACTION_PENDING: ["VERIFYING", "INVESTIGATING"],
  VERIFYING: ["CLOSED", "ACTION_PENDING"],
  CLOSED: ["INVESTIGATING"],
};

export type MoveProblem =
  | "INVALID_MOVE"
  | "NEEDS_OWNER"
  | "NEEDS_ACTION"
  | "OPEN_ACTIONS"
  | "UNVERIFIED_ACTIONS";

export function nextStatuses(from: IncidentStatus): IncidentStatus[] {
  return moves[from];
}

export function needsOwner(status: IncidentStatus): boolean {
  return status !== "NEW" && status !== "TRIAGED";
}

// Null when the move is allowed, otherwise why not.
export function checkMove(
  from: IncidentStatus,
  to: IncidentStatus,
  context: { ownerId: string | null; actions: { status: ActionStatus }[] },
): MoveProblem | null {
  if (!moves[from].includes(to)) return "INVALID_MOVE";
  if (needsOwner(to) && !context.ownerId) return "NEEDS_OWNER";

  // An incident is checked and closed only on the strength of its actions.
  if (to === "VERIFYING" || to === "CLOSED") {
    if (context.actions.length === 0) return "NEEDS_ACTION";
    if (context.actions.some((action) => action.status === "OPEN")) return "OPEN_ACTIONS";
  }
  if (to === "CLOSED" && context.actions.some((action) => action.status !== "VERIFIED")) {
    return "UNVERIFIED_ACTIONS";
  }
  return null;
}

// Checking the work, closing and reopening stay with the quality team.
const headMoves = [
  "INVESTIGATING>ACTION_PENDING",
  "ACTION_PENDING>INVESTIGATING",
  "ACTION_PENDING>VERIFYING",
];

// A department head moves their own incidents through the working stages only.
export function canRoleMove(role: Role, from: IncidentStatus, to: IncidentStatus): boolean {
  if (!moves[from].includes(to)) return false;
  if (role === "QUALITY") return true;
  return role === "HOD" && headMoves.includes(`${from}>${to}`);
}
