// Rules for corrective actions: who may move them, and overdue maths. Unit tested.
import type { ActionStatus, IncidentStatus, Role } from "@prisma/client";

import { dateOnly } from "@/lib/dates";

type DatedAction = { status: ActionStatus; dueDate: Date };

const DAY_MS = 24 * 60 * 60 * 1000;
const daysBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / DAY_MS;

// Days past the due date; 0 for actions that are done or not yet late.
export function daysOverdue(action: DatedAction, today: string): number {
  if (action.status !== "OPEN") return 0;
  return Math.max(0, daysBetween(dateOnly(action.dueDate), today));
}

export function isOverdue(action: DatedAction, today: string): boolean {
  return daysOverdue(action, today) > 0;
}

// Due today or in the next six days.
export function isDueThisWeek(action: DatedAction, today: string): boolean {
  const days = daysBetween(today, dateOnly(action.dueDate));
  return action.status === "OPEN" && days >= 0 && days <= 6;
}

export function reminderLists<T extends DatedAction>(actions: T[], today: string) {
  const sorted = [...actions].sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime());
  return {
    overdue: sorted.filter((action) => isOverdue(action, today)),
    dueThisWeek: sorted.filter((action) => isDueThisWeek(action, today)),
  };
}

const actionMoves: Record<ActionStatus, ActionStatus[]> = {
  OPEN: ["DONE"],
  DONE: ["VERIFIED", "OPEN"],
  VERIFIED: ["OPEN"],
};

// Null when allowed. A department head can only report their own action as done.
export function checkActionMove(
  from: ActionStatus,
  to: ActionStatus,
  actor: { role: Role; isOwner: boolean },
): "INVALID_MOVE" | "FORBIDDEN" | null {
  if (actor.role !== "QUALITY" && !(actor.role === "HOD" && actor.isOwner)) return "FORBIDDEN";
  if (!actionMoves[from].includes(to)) return "INVALID_MOVE";
  if (actor.role === "HOD" && !(from === "OPEN" && to === "DONE")) return "FORBIDDEN";
  return null;
}

// Actions come out of the investigation, so they are added during or after it.
export function canAddActions(status: IncidentStatus): boolean {
  return status === "INVESTIGATING" || status === "ACTION_PENDING";
}
