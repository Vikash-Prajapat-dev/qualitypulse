// Monthly numbers: indicator values and department patient days.
import type { Prisma } from "@prisma/client";

import { writeAudit } from "@/lib/audit";
import { db } from "@/lib/db";
import { controlLimits, currentMonth, lastMonths, rate } from "@/lib/indicators";
import { indicatorValueSchema, monthEntrySchema, monthSchema } from "@/lib/validation";

type Tx = Prisma.TransactionClient;
type Value = { numerator: number; denominator: number; note: string | null };

export function listValues(indicatorId: string) {
  return db.indicatorValue.findMany({
    where: { indicatorId },
    select: { month: true, numerator: true, denominator: true, note: true },
    orderBy: { month: "asc" },
  });
}

// Writes one month's figures and logs the old ones. Unchanged figures are skipped.
async function upsertValue(
  tx: Tx,
  actorUserId: string,
  indicatorId: string,
  month: string,
  value: Value,
) {
  const where = { indicatorId_month: { indicatorId, month } };
  const before = await tx.indicatorValue.findUnique({
    where,
    select: { numerator: true, denominator: true, note: true },
  });
  if (
    before &&
    before.numerator === value.numerator &&
    before.denominator === value.denominator &&
    before.note === value.note
  ) {
    return false;
  }

  await tx.indicatorValue.upsert({
    where,
    create: { ...value, indicatorId, month, enteredById: actorUserId },
    update: { ...value, enteredById: actorUserId },
  });
  await writeAudit(tx, {
    actorUserId,
    action: "indicatorValue.save",
    entity: "Indicator",
    entityId: indicatorId,
    meta: { month, before, after: value },
  });
  return true;
}

export async function saveValue(actorUserId: string, indicatorId: string, input: unknown) {
  const { month, ...value } = indicatorValueSchema.parse(input);
  return db.$transaction(async (tx) => {
    await tx.indicator.findUniqueOrThrow({ where: { id: indicatorId }, select: { id: true } });
    await upsertValue(tx, actorUserId, indicatorId, month, value);
    return { month, ...value };
  });
}

export async function getMonthEntry(monthInput: string) {
  const month = monthSchema.parse(monthInput);
  const [indicators, departments] = await Promise.all([
    db.indicator.findMany({
      where: { active: true },
      include: { values: { where: { month } }, department: { select: { name: true } } },
      orderBy: { name: "asc" },
    }),
    db.department.findMany({
      select: { id: true, name: true, patientDays: { where: { month } } },
      orderBy: { name: "asc" },
    }),
  ]);
  return { month, indicators, departments };
}

export async function saveMonth(actorUserId: string, input: unknown) {
  const { month, values, patientDays } = monthEntrySchema.parse(input);

  return db.$transaction(async (tx) => {
    let saved = 0;
    for (const { indicatorId, ...value } of values) {
      if (await upsertValue(tx, actorUserId, indicatorId, month, value)) saved += 1;
    }

    for (const { departmentId, patientDays: days } of patientDays) {
      const where = { departmentId_month: { departmentId, month } };
      const before = await tx.departmentPatientDays.findUnique({ where });
      if (before?.patientDays === days) continue;
      await tx.departmentPatientDays.upsert({
        where,
        create: { departmentId, month, patientDays: days, enteredById: actorUserId },
        update: { patientDays: days, enteredById: actorUserId },
      });
      await writeAudit(tx, {
        actorUserId,
        action: "patientDays.save",
        entity: "Department",
        entityId: departmentId,
        meta: { month, before: before?.patientDays ?? null, after: days },
      });
      saved += 1;
    }
    return { saved };
  });
}

// The newest 24 months of one indicator, with gaps left as "no data".
export async function getChart(indicatorId: string) {
  const indicator = await db.indicator.findUniqueOrThrow({
    where: { id: indicatorId },
    include: { values: true, department: { select: { name: true } } },
  });
  const byMonth = new Map(indicator.values.map((v) => [v.month, v]));
  const latest = indicator.values.map((v) => v.month).sort().at(-1) ?? currentMonth();
  const window = lastMonths(latest, 24);
  const first = window.findIndex((m) => byMonth.has(m));

  const points = (first < 0 ? [] : window.slice(first)).map((month) => {
    const value = byMonth.get(month);
    return {
      month,
      numerator: value?.numerator ?? null,
      denominator: value?.denominator ?? null,
      note: value?.note ?? null,
      rate: value ? rate(value.numerator, value.denominator, indicator.scale) : null,
    };
  });
  return { indicator, points, limits: controlLimits(points.map((p) => p.rate)) };
}

// Each active indicator with its most recent rate.
export async function listCharts() {
  const indicators = await db.indicator.findMany({
    where: { active: true },
    include: {
      values: { orderBy: { month: "desc" }, take: 1 },
      department: { select: { name: true } },
    },
    orderBy: { name: "asc" },
  });
  return indicators.map(({ values, ...indicator }) => {
    const value = values[0];
    return {
      ...indicator,
      month: value?.month ?? null,
      rate: value ? rate(value.numerator, value.denominator, indicator.scale) : null,
    };
  });
}
