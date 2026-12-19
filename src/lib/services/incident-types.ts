import { writeAudit } from "@/lib/audit";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { incidentTypeSchema } from "@/lib/validation";

export const listIncidentTypes = () => db.incidentType.findMany({ orderBy: { name: "asc" } });

// Types are switched off, never deleted: old incidents still refer to them.
export async function saveIncidentType(actorUserId: string, id: string | null, input: unknown) {
  const data = incidentTypeSchema.parse(input);

  return db.$transaction(async (tx) => {
    const clash = await tx.incidentType.findFirst({
      where: { name: { equals: data.name, mode: "insensitive" }, NOT: id ? { id } : undefined },
    });
    if (clash) throw new AppError("DUPLICATE");

    const saved = id
      ? await tx.incidentType.update({ where: { id }, data })
      : await tx.incidentType.create({ data });
    await writeAudit(tx, {
      actorUserId,
      action: id ? "incidentType.update" : "incidentType.create",
      entity: "IncidentType",
      entityId: saved.id,
      meta: data,
    });
    return saved;
  });
}
