import { writeAudit } from "@/lib/audit";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { departmentSchema } from "@/lib/validation";

export const listDepartments = () => db.department.findMany({ orderBy: { name: "asc" } });

export async function saveDepartment(actorUserId: string, id: string | null, input: unknown) {
  const data = departmentSchema.parse(input);

  return db.$transaction(async (tx) => {
    const clash = await tx.department.findFirst({
      where: { name: { equals: data.name, mode: "insensitive" }, NOT: id ? { id } : undefined },
    });
    if (clash) throw new AppError("DUPLICATE");

    const saved = id
      ? await tx.department.update({ where: { id }, data })
      : await tx.department.create({ data });
    await writeAudit(tx, {
      actorUserId,
      action: id ? "department.update" : "department.create",
      entity: "Department",
      entityId: saved.id,
      meta: data,
    });
    return saved;
  });
}
