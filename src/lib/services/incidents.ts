import { Prisma, type Role } from "@prisma/client";

import { isOverdue } from "@/lib/actions";
import { writeAudit } from "@/lib/audit";
import { todayInIndia } from "@/lib/dates";
import { db } from "@/lib/db";
import { isDemo } from "@/lib/demo";
import { AppError } from "@/lib/errors";
import { canRoleMove, checkMove, needsOwner, nextStatuses } from "@/lib/incident-status";
import { MAX_PHOTO_BYTES, stripJpegMetadata } from "@/lib/photo";
import { incidentFilterSchema, incidentUpdateSchema, reportSchema } from "@/lib/validation";

export const PAGE_SIZE = 50;

export type Viewer = { id: string; role: Role; departmentId: string | null };

// A department head only ever sees their own department.
export function incidentScope(viewer: Viewer): Prisma.IncidentWhereInput {
  if (viewer.role !== "HOD") return {};
  return { departmentId: viewer.departmentId ?? "none" };
}

function preparePhoto(base64: string) {
  const bytes = Buffer.from(base64, "base64");
  if (bytes.length > MAX_PHOTO_BYTES) throw new AppError("TOO_LARGE", "Photo is too large");
  const clean = stripJpegMetadata(bytes);
  if (!clean) throw new AppError("BAD_PHOTO", "The photo must be a JPEG image");
  return clean;
}

// The public report form. `signedInUserId` is ignored for anonymous reports.
export async function reportIncident(input: unknown, signedInUserId: string | null) {
  const { photo, contact, ...fields } = reportSchema.parse(input);
  const reporterUserId = fields.anonymous ? null : signedInUserId;
  const reporterContact = fields.anonymous ? null : contact;
  // The public demo keeps no uploads from strangers.
  const data = photo && !isDemo() ? preparePhoto(photo) : null;

  const [department, type] = await Promise.all([
    db.department.findUnique({ where: { id: fields.departmentId }, select: { id: true } }),
    db.incidentType.findFirst({ where: { id: fields.typeId, active: true }, select: { id: true } }),
  ]);
  if (!department || !type) throw new AppError("BAD_REQUEST", "Unknown department or type");

  return db.$transaction(async (tx) => {
    const incident = await tx.incident.create({
      data: { ...fields, reporterUserId, reporterContact },
      select: { id: true, number: true },
    });
    if (data) {
      await tx.incidentPhoto.create({ data: { incidentId: incident.id, data } });
      await tx.incident.update({
        where: { id: incident.id },
        data: { photoUrl: `/api/incidents/${incident.id}/photo` },
      });
    }
    // No IP address is recorded, and no actor for an anonymous report.
    await writeAudit(tx, {
      actorUserId: reporterUserId,
      action: "incident.create",
      entity: "Incident",
      entityId: incident.id,
    });
    return { number: incident.number };
  });
}

const summary = {
  id: true,
  number: true,
  reportedAt: true,
  occurredAt: true,
  severity: true,
  status: true,
  description: true,
  department: { select: { id: true, name: true } },
  type: { select: { id: true, name: true } },
  owner: { select: { id: true, name: true } },
  actions: { select: { status: true, dueDate: true } },
} satisfies Prisma.IncidentSelect;

export async function listIncidents(viewer: Viewer, filterInput: unknown = {}) {
  const filter = incidentFilterSchema.parse(filterInput);
  const today = todayInIndia();
  const where: Prisma.IncidentWhereInput = {
    AND: [
      incidentScope(viewer),
      filter.status === "OPEN"
        ? { status: { not: "CLOSED" } }
        : filter.status
          ? { status: filter.status }
          : {},
      filter.severity ? { severity: filter.severity } : {},
      filter.departmentId ? { departmentId: filter.departmentId } : {},
      // Same rule as isOverdue(), expressed as a query.
      filter.overdue
        ? { actions: { some: { status: "OPEN", dueDate: { lt: new Date(today) } } } }
        : {},
    ],
  };

  const [rows, total] = await Promise.all([
    db.incident.findMany({
      where,
      select: summary,
      orderBy: { reportedAt: "desc" },
      skip: (filter.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    db.incident.count({ where }),
  ]);

  const incidents = rows.map(({ actions, ...incident }) => ({
    ...incident,
    overdueActions: actions.filter((action) => isOverdue(action, today)).length,
  }));
  return { incidents, total, page: filter.page, pageSize: PAGE_SIZE };
}

export async function getIncident(viewer: Viewer, id: string) {
  // Only the quality team sees who reported, so reporting stays safe.
  const reporter = viewer.role === "QUALITY";
  const incident = await db.incident.findFirst({
    where: { AND: [{ id }, incidentScope(viewer)] },
    select: {
      ...summary,
      patientRef: true,
      anonymous: true,
      photoUrl: true,
      closedAt: true,
      reporter: reporter ? { select: { name: true } } : false,
      reporterContact: reporter,
      investigation: {
        select: {
          factors: true,
          fiveWhys: true,
          rootCause: true,
          updatedAt: true,
          updatedBy: { select: { name: true } },
        },
      },
      actions: {
        select: {
          id: true,
          text: true,
          status: true,
          dueDate: true,
          doneOn: true,
          verificationNote: true,
          owner: { select: { id: true, name: true } },
        },
        orderBy: [{ dueDate: "asc" }, { id: "asc" }],
      },
    },
  });
  if (!incident) throw new AppError("NOT_FOUND");
  return incident;
}

export async function getIncidentPhoto(viewer: Viewer, id: string) {
  const photo = await db.incidentPhoto.findFirst({
    where: { incidentId: id, incident: incidentScope(viewer) },
    select: { data: true },
  });
  if (!photo) throw new AppError("NOT_FOUND");
  return photo.data;
}

// Quality coordinators, and department heads who belong to the incident's department.
export function listOwners(departmentId: string) {
  return db.user.findMany({
    where: { active: true, OR: [{ role: "QUALITY" }, { role: "HOD", departmentId }] },
    select: { id: true, name: true, role: true },
    orderBy: { name: "asc" },
  });
}

// The moves to offer this viewer, each with the reason it is blocked, if any.
export function movesFor(
  viewer: Viewer,
  incident: {
    status: Parameters<typeof nextStatuses>[0];
    owner: { id: string } | null;
    actions: { status: "OPEN" | "DONE" | "VERIFIED" }[];
  },
) {
  return nextStatuses(incident.status)
    .filter((to) => canRoleMove(viewer.role, incident.status, to))
    .map((to) => ({
      to,
      problem: checkMove(incident.status, to, {
        ownerId: incident.owner?.id ?? null,
        actions: incident.actions,
      }),
    }));
}

// Triage, assignment and status moves. Every change is logged with before and after.
export async function updateIncident(viewer: Viewer, id: string, input: unknown) {
  const patch = incidentUpdateSchema.parse(input);
  if (viewer.role !== "QUALITY" && Object.keys(patch).some((key) => key !== "status")) {
    throw new AppError("FORBIDDEN", "Only the quality team can triage and assign");
  }

  return db.$transaction(
    async (tx) => {
      const before = await tx.incident.findFirst({
        where: { AND: [{ id }, incidentScope(viewer)] },
        select: {
          status: true,
          ownerId: true,
          severity: true,
          typeId: true,
          departmentId: true,
          actions: { select: { status: true } },
        },
      });
      if (!before) throw new AppError("NOT_FOUND");

      const { actions, ...current } = before;
      const after = { ...current, ...patch };
      const changed = (Object.keys(patch) as (keyof typeof patch)[]).filter(
        (key) => patch[key] !== current[key],
      );

      if (before.status === "CLOSED" && changed.some((key) => key !== "status")) {
        throw new AppError("INCIDENT_CLOSED", "Reopen the incident to change it");
      }

      if (patch.status !== undefined) {
        const problem = checkMove(before.status, patch.status, {
          ownerId: after.ownerId,
          actions,
        });
        if (problem === "INVALID_MOVE") throw new AppError(problem);
        if (!canRoleMove(viewer.role, before.status, patch.status)) {
          throw new AppError("FORBIDDEN", "Only the quality team can make this move");
        }
        if (problem) throw new AppError(problem);
      } else if (needsOwner(after.status) && !after.ownerId) {
        throw new AppError("NEEDS_OWNER");
      }

      // Check the owner when it changes, or when the incident moves department.
      if (after.ownerId && (changed.includes("ownerId") || changed.includes("departmentId"))) {
        const owner = await tx.user.findFirst({
          where: {
            id: after.ownerId,
            active: true,
            OR: [{ role: "QUALITY" }, { role: "HOD", departmentId: after.departmentId }],
          },
          select: { id: true },
        });
        if (!owner) throw new AppError("OWNER_INVALID");
      }

      if (changed.length === 0) return { id, status: before.status };

      const closedAt =
        patch.status === "CLOSED" ? new Date() : before.status === "CLOSED" ? null : undefined;
      await tx.incident.update({ where: { id }, data: { ...patch, closedAt } });
      await writeAudit(tx, {
        actorUserId: viewer.id,
        action: "incident.update",
        entity: "Incident",
        entityId: id,
        meta: Object.fromEntries(changed.map((key) => [key, [current[key], after[key]]])),
      });
      return { id, status: after.status };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}
