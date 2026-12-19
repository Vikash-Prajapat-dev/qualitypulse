import { z } from "zod";

import { writeAudit } from "@/lib/audit";
import { db } from "@/lib/db";
import { starterIndicators } from "@/lib/indicator-definitions";
import { indicatorSchema, indicatorUpdateSchema } from "@/lib/validation";

export const listIndicators = () =>
  db.indicator.findMany({ orderBy: [{ active: "desc" }, { name: "asc" }] });

export async function createIndicator(actorUserId: string, input: unknown) {
  const data = indicatorSchema.parse(input);

  return db.$transaction(async (tx) => {
    const saved = await tx.indicator.create({ data });
    await writeAudit(tx, {
      actorUserId,
      action: "indicator.create",
      entity: "Indicator",
      entityId: saved.id,
      meta: data,
    });
    return saved;
  });
}

export async function updateIndicator(actorUserId: string, id: string, input: unknown) {
  const patch = z.record(z.string(), z.unknown()).parse(input);

  return db.$transaction(async (tx) => {
    const before = await tx.indicator.findUniqueOrThrow({ where: { id } });
    // Fields left out of the request keep their current value.
    const data = indicatorUpdateSchema.parse({ ...before, ...patch });
    const saved = await tx.indicator.update({ where: { id }, data });
    await writeAudit(tx, {
      actorUserId,
      action: "indicator.update",
      entity: "Indicator",
      entityId: id,
      meta: { before, after: data },
    });
    return saved;
  });
}

// Adds the definitions that are missing. Existing ones keep the admin's edits.
export async function importIndicators(actorUserId: string) {
  const definitions = starterIndicators();

  return db.$transaction(async (tx) => {
    const { count } = await tx.indicator.createMany({ data: definitions, skipDuplicates: true });
    if (count > 0) {
      await writeAudit(tx, {
        actorUserId,
        action: "indicator.import",
        entity: "Indicator",
        entityId: "starter-set",
        meta: { added: count },
      });
    }
    return { added: count, skipped: definitions.length - count };
  });
}
