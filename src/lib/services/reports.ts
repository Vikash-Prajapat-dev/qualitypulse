// Scorecards, reports, CSV export and the audit log.
import type { Role } from "@prisma/client";

import { isOverdue } from "@/lib/actions";
import { writeAudit } from "@/lib/audit";
import { todayInIndia } from "@/lib/dates";
import { db } from "@/lib/db";
import { isOffTarget, lastMonths, rate } from "@/lib/indicators";
import { monthBounds, summarise, toCsv } from "@/lib/reports";
import { monthSchema } from "@/lib/validation";

export async function getScorecard(monthInput: string) {
  const month = monthSchema.parse(monthInput);
  const { start, end } = monthBounds(month);
  const today = todayInIndia();

  const [departments, indicators, open] = await Promise.all([
    db.department.findMany({
      select: {
        id: true,
        name: true,
        patientDays: { where: { month } },
        _count: { select: { incidents: { where: { occurredAt: { gte: start, lt: end } } } } },
      },
      orderBy: { name: "asc" },
    }),
    db.indicator.findMany({
      where: { active: true },
      include: { values: { where: { month } } },
      orderBy: { name: "asc" },
    }),
    db.action.findMany({
      where: { status: "OPEN" },
      select: { status: true, dueDate: true, incident: { select: { departmentId: true } } },
    }),
  ]);

  const scored = indicators.map(({ values, ...indicator }) => {
    const value = values[0];
    const result = value ? rate(value.numerator, value.denominator, indicator.scale) : null;
    return {
      id: indicator.id,
      name: indicator.name,
      scale: indicator.scale,
      departmentId: indicator.departmentId,
      target: indicator.target,
      rate: result,
      offTarget: isOffTarget(result, indicator.target, indicator.goodDirection),
    };
  });
  const overdue = open.filter((action) => isOverdue(action, today));

  return {
    month,
    hospital: scored.filter((i) => i.departmentId === null),
    departments: departments.map((department) => {
      const incidents = department._count.incidents;
      const patientDays = department.patientDays[0]?.patientDays ?? null;
      return {
        id: department.id,
        name: department.name,
        incidents,
        patientDays,
        per1000: patientDays === null ? null : rate(incidents, patientDays, 1000),
        overdueActions: overdue.filter((a) => a.incident.departmentId === department.id).length,
        indicators: scored.filter((i) => i.departmentId === department.id),
      };
    }),
  };
}

// Incidents by type, department and severity for the months ending at `month`.
export async function getIncidentTrends(monthInput: string, count = 6) {
  const months = lastMonths(monthSchema.parse(monthInput), count);
  const incidents = await db.incident.findMany({
    where: {
      occurredAt: { gte: monthBounds(months[0]!).start, lt: monthBounds(months.at(-1)!).end },
    },
    select: {
      occurredAt: true,
      severity: true,
      type: { select: { name: true } },
      department: { select: { name: true } },
    },
  });
  return { months, ...summarise(incidents, months) };
}

// How long closing took, and how many actions falling due were finished.
export async function getActionStats(monthInput: string, count = 6) {
  const months = lastMonths(monthSchema.parse(monthInput), count);
  const { start } = monthBounds(months[0]!);
  const { end } = monthBounds(months.at(-1)!);
  const today = todayInIndia();

  const [closed, actions] = await Promise.all([
    db.incident.findMany({
      where: { closedAt: { gte: start, lt: end } },
      select: { reportedAt: true, closedAt: true },
    }),
    // Due so far within the period; later dates have had no chance to be met.
    db.action.findMany({
      where: {
        dueDate: {
          gte: new Date(`${months[0]}-01`),
          lte: new Date(today),
          lt: new Date(todayInIndia(end)),
        },
      },
      select: { status: true, dueDate: true, doneOn: true },
    }),
  ]);

  const days = closed.map((i) => (i.closedAt!.getTime() - i.reportedAt.getTime()) / 86_400_000);
  return {
    months,
    closedCount: closed.length,
    averageDaysToClose: days.length
      ? Math.round(days.reduce((a, b) => a + b, 0) / days.length)
      : null,
    actionsDue: actions.length,
    actionsDone: actions.filter((a) => a.status !== "OPEN").length,
    actionsOnTime: actions.filter((a) => a.doneOn && a.doneOn <= a.dueDate).length,
  };
}

// Reporter identity and contact are never exported. Free text only for the quality team.
export async function exportIncidentsCsv(viewer: { id: string; role: Role }) {
  const withText = viewer.role === "QUALITY";
  const incidents = await db.incident.findMany({
    select: {
      number: true,
      reportedAt: true,
      occurredAt: true,
      severity: true,
      status: true,
      closedAt: true,
      anonymous: true,
      description: withText,
      department: { select: { name: true } },
      type: { select: { name: true } },
      owner: { select: { name: true } },
      investigation: { select: { factors: true, rootCause: withText } },
    },
    orderBy: { number: "asc" },
  });

  const header = [
    "number", "reported_at", "occurred_at", "department", "type", "severity", "status",
    "owner", "closed_at", "anonymous", "factors",
    ...(withText ? ["root_cause", "description"] : []),
  ];
  const rows = incidents.map((i) => [
    i.number,
    i.reportedAt.toISOString(),
    i.occurredAt.toISOString(),
    i.department.name,
    i.type.name,
    i.severity,
    i.status,
    i.owner?.name,
    i.closedAt?.toISOString(),
    i.anonymous ? "yes" : "no",
    i.investigation?.factors.join(" "),
    ...(withText ? [i.investigation?.rootCause, i.description] : []),
  ]);

  await writeAudit(db, {
    actorUserId: viewer.id,
    action: "export.incidents",
    entity: "Export",
    entityId: "incidents",
    meta: { rows: rows.length },
  });
  return toCsv([header, ...rows]);
}

export const AUDIT_PAGE_SIZE = 50;

// For admins, who do not see incidents: no reporter, and no incident details.
export async function listAuditLog(pageInput: unknown) {
  const page = Math.max(1, Math.trunc(Number(pageInput)) || 1);
  const [entries, total] = await Promise.all([
    db.auditLog.findMany({
      select: {
        id: true,
        at: true,
        action: true,
        entity: true,
        entityId: true,
        meta: true,
        actor: { select: { name: true } },
      },
      orderBy: [{ at: "desc" }, { id: "desc" }],
      skip: (page - 1) * AUDIT_PAGE_SIZE,
      take: AUDIT_PAGE_SIZE,
    }),
    db.auditLog.count(),
  ]);

  return {
    page,
    pages: Math.max(1, Math.ceil(total / AUDIT_PAGE_SIZE)),
    entries: entries.map((entry) => ({
      ...entry,
      actor: entry.action === "incident.create" ? null : (entry.actor?.name ?? null),
      meta: entry.entity === "Incident" ? null : entry.meta,
    })),
  };
}
