// Investigation, corrective actions and the incident timeline.
import { Prisma } from "@prisma/client";

import { canAddActions, checkActionMove, reminderLists } from "@/lib/actions";
import { writeAudit } from "@/lib/audit";
import { todayInIndia } from "@/lib/dates";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { incidentScope, type Viewer } from "@/lib/services/incidents";
import { actionUpdateSchema, investigationSchema, newActionSchema } from "@/lib/validation";

type Tx = Prisma.TransactionClient;
const serializable = { isolationLevel: Prisma.TransactionIsolationLevel.Serializable };

function requireQuality(viewer: Viewer) {
  if (viewer.role !== "QUALITY") throw new AppError("FORBIDDEN", "Only the quality team can do this");
}

// The incident, if this viewer may see it and it can still be changed.
async function openIncident(tx: Tx, viewer: Viewer, id: string) {
  const incident = await tx.incident.findFirst({
    where: { AND: [{ id }, incidentScope(viewer)] },
    select: { status: true },
  });
  if (!incident) throw new AppError("NOT_FOUND");
  if (incident.status === "CLOSED") {
    throw new AppError("INCIDENT_CLOSED", "Reopen the incident to change it");
  }
  return incident;
}

const actionOwner = {
  active: true,
  role: { in: ["QUALITY", "HOD"] },
} satisfies Prisma.UserWhereInput;

async function requireActionOwner(tx: Tx, id: string) {
  const owner = await tx.user.findFirst({ where: { id, ...actionOwner }, select: { id: true } });
  if (!owner) throw new AppError("OWNER_INVALID");
}

function requireFutureDate(date: string) {
  if (date < todayInIndia()) throw new AppError("PAST_DUE_DATE", "The due date has passed");
}

export function listActionOwners() {
  return db.user.findMany({
    where: actionOwner,
    select: { id: true, name: true, role: true },
    orderBy: { name: "asc" },
  });
}

export async function saveInvestigation(viewer: Viewer, incidentId: string, input: unknown) {
  requireQuality(viewer);
  const data = investigationSchema.parse(input);

  return db.$transaction(async (tx) => {
    const incident = await openIncident(tx, viewer, incidentId);
    if (incident.status === "NEW") throw new AppError("NOT_AT_THIS_STAGE", "Triage it first");

    const before = await tx.investigation.findUnique({
      where: { incidentId },
      select: { factors: true, fiveWhys: true, rootCause: true },
    });
    await tx.investigation.upsert({
      where: { incidentId },
      create: { ...data, incidentId, updatedById: viewer.id },
      update: { ...data, updatedById: viewer.id },
    });
    await writeAudit(tx, {
      actorUserId: viewer.id,
      action: "investigation.save",
      entity: "Incident",
      entityId: incidentId,
      meta: { before, after: data },
    });
    return { ...data };
  }, serializable);
}

export async function addAction(viewer: Viewer, incidentId: string, input: unknown) {
  requireQuality(viewer);
  const data = newActionSchema.parse(input);
  requireFutureDate(data.dueDate);

  return db.$transaction(async (tx) => {
    const incident = await openIncident(tx, viewer, incidentId);
    if (!canAddActions(incident.status)) {
      throw new AppError("NOT_AT_THIS_STAGE", "Actions are added while investigating");
    }
    await requireActionOwner(tx, data.ownerId);

    const action = await tx.action.create({
      data: { ...data, dueDate: new Date(data.dueDate), incidentId },
      select: { id: true },
    });
    await writeAudit(tx, {
      actorUserId: viewer.id,
      action: "action.create",
      entity: "Incident",
      entityId: incidentId,
      meta: { actionId: action.id, ...data },
    });
    return action;
  }, serializable);
}

const events = { OPEN: "action.reopen", DONE: "action.done", VERIFIED: "action.verify" } as const;

export async function updateAction(viewer: Viewer, incidentId: string, input: unknown) {
  const { actionId, status, verificationNote, ...edit } = actionUpdateSchema.parse(input);

  return db.$transaction(async (tx) => {
    const action = await tx.action.findFirst({
      where: { id: actionId, incidentId },
      select: {
        status: true,
        text: true,
        ownerId: true,
        dueDate: true,
        incident: { select: { status: true, departmentId: true } },
      },
    });
    // A department head reaches actions they own, or ones in their department.
    const isOwner = action?.ownerId === viewer.id;
    const reachable =
      viewer.role !== "HOD" || isOwner || action?.incident.departmentId === viewer.departmentId;
    if (!action || !reachable) throw new AppError("NOT_FOUND");
    if (action.incident.status === "CLOSED") {
      throw new AppError("INCIDENT_CLOSED", "Reopen the incident to change it");
    }

    const log = (name: string, meta: Prisma.InputJsonObject) =>
      writeAudit(tx, {
        actorUserId: viewer.id,
        action: name,
        entity: "Incident",
        entityId: incidentId,
        meta: { actionId, ...meta },
      });

    if (status) {
      const problem = checkActionMove(action.status, status, { role: viewer.role, isOwner });
      if (problem) throw new AppError(problem);

      await tx.action.update({
        where: { id: actionId },
        data: {
          status,
          doneOn:
            status === "DONE" ? new Date(todayInIndia()) : status === "OPEN" ? null : undefined,
          verificationNote: status === "OPEN" ? null : verificationNote,
        },
      });
      await log(events[status], {
        status: [action.status, status],
        ...(verificationNote && { verificationNote }),
      });

      // An incident being checked goes back to waiting if an action is reopened.
      if (status === "OPEN" && action.incident.status === "VERIFYING") {
        await tx.incident.update({ where: { id: incidentId }, data: { status: "ACTION_PENDING" } });
        await writeAudit(tx, {
          actorUserId: viewer.id,
          action: "incident.update",
          entity: "Incident",
          entityId: incidentId,
          meta: { status: ["VERIFYING", "ACTION_PENDING"] },
        });
      }
      return { id: actionId, status };
    }

    requireQuality(viewer);
    if (action.status !== "OPEN") {
      throw new AppError("NOT_AT_THIS_STAGE", "Only open actions can be edited");
    }
    if (edit.ownerId && edit.ownerId !== action.ownerId) await requireActionOwner(tx, edit.ownerId);
    const oldDue = action.dueDate.toISOString().slice(0, 10);
    if (edit.dueDate && edit.dueDate !== oldDue) requireFutureDate(edit.dueDate);

    await tx.action.update({
      where: { id: actionId },
      data: { ...edit, dueDate: edit.dueDate ? new Date(edit.dueDate) : undefined },
    });
    await log("action.edit", {
      before: { text: action.text, ownerId: action.ownerId, dueDate: oldDue },
      after: edit,
    });
    return { id: actionId, status: action.status };
  }, serializable);
}

// Unfinished business across incidents: what is open, late or waiting to be checked.
export async function actionBoard(viewer: Viewer) {
  const rows = await db.action.findMany({
    where: {
      status: { in: ["OPEN", "DONE"] },
      incident: { status: { not: "CLOSED" } },
      ...(viewer.role === "HOD" && {
        OR: [{ ownerId: viewer.id }, { incident: incidentScope(viewer) }],
      }),
    },
    select: {
      id: true,
      text: true,
      status: true,
      dueDate: true,
      owner: { select: { id: true, name: true } },
      incident: {
        select: {
          id: true,
          number: true,
          departmentId: true,
          department: { select: { name: true } },
        },
      },
    },
    orderBy: { dueDate: "asc" },
  });

  const actions = rows.map((action) => ({
    ...action,
    canOpen: viewer.role !== "HOD" || action.incident.departmentId === viewer.departmentId,
    canMarkDone:
      checkActionMove(action.status, "DONE", {
        role: viewer.role,
        isOwner: action.owner.id === viewer.id,
      }) === null,
  }));

  const { overdue, dueThisWeek } = reminderLists(actions, todayInIndia());
  const listed = new Set([...overdue, ...dueThisWeek]);
  return {
    overdue,
    dueThisWeek,
    later: actions.filter((a) => a.status === "OPEN" && !listed.has(a)),
    awaitingCheck: actions.filter((a) => a.status === "DONE"),
  };
}

export type TimelineEvent = {
  at: Date;
  kind: string;
  actor: string | null;
  from?: string;
  to?: string;
  text?: string;
};

export async function getTimeline(viewer: Viewer, incidentId: string): Promise<TimelineEvent[]> {
  const incident = await db.incident.findFirst({
    where: { AND: [{ id: incidentId }, incidentScope(viewer)] },
    select: {
      occurredAt: true,
      reportedAt: true,
      closedAt: true,
      actions: { select: { id: true, text: true } },
    },
  });
  if (!incident) throw new AppError("NOT_FOUND");

  const entries = await db.auditLog.findMany({
    // The "created" entry is left out: its actor is the reporter, who is not to be shown here.
    where: { entity: "Incident", entityId: incidentId, action: { not: "incident.create" } },
    select: { action: true, at: true, meta: true, actor: { select: { name: true } } },
    orderBy: { at: "asc" },
  });
  const texts = new Map(incident.actions.map((a) => [a.id, a.text]));

  const logged = entries.map((entry): TimelineEvent => {
    const meta = (entry.meta ?? {}) as { status?: [string, string]; actionId?: string };
    const base = { at: entry.at, actor: entry.actor?.name ?? null };
    if (entry.action === "incident.update") {
      return meta.status
        ? { ...base, kind: "status", from: meta.status[0], to: meta.status[1] }
        : { ...base, kind: "triage" };
    }
    return { ...base, kind: entry.action, text: texts.get(meta.actionId ?? "") };
  });

  const facts: TimelineEvent[] = [
    { at: incident.occurredAt, kind: "occurred", actor: null },
    { at: incident.reportedAt, kind: "reported", actor: null },
  ];
  // Seeded or imported incidents have a closing time but no log entry for it.
  if (incident.closedAt && !logged.some((e) => e.to === "CLOSED")) {
    facts.push({ at: incident.closedAt, kind: "closed", actor: null });
  }
  return [...facts, ...logged].sort((a, b) => a.at.getTime() - b.at.getTime());
}
