import { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";

import { writeAudit } from "@/lib/audit";
import { db } from "@/lib/db";
import { refuseInDemo } from "@/lib/demo";
import { AppError } from "@/lib/errors";
import { newUserSchema, userUpdateSchema } from "@/lib/validation";

const publicFields = {
  id: true,
  name: true,
  phone: true,
  role: true,
  departmentId: true,
  active: true,
} satisfies Prisma.UserSelect;

export const listUsers = () =>
  db.user.findMany({ select: publicFields, orderBy: [{ active: "desc" }, { name: "asc" }] });

export async function createUser(actorUserId: string, input: unknown) {
  refuseInDemo();
  const { password, ...data } = newUserSchema.parse(input);
  const passwordHash = await bcrypt.hash(password, 12);

  return db.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: { ...data, passwordHash },
      select: publicFields,
    });
    await writeAudit(tx, {
      actorUserId,
      action: "user.create",
      entity: "User",
      entityId: user.id,
      meta: { role: user.role, departmentId: user.departmentId },
    });
    return user;
  });
}

export async function updateUser(actorUserId: string, id: string, input: unknown) {
  refuseInDemo();
  const { password, ...data } = userUpdateSchema.parse(input);
  if (actorUserId === id && (!data.active || data.role !== "ADMIN")) {
    throw new AppError("SELF_LOCKOUT");
  }
  const passwordHash = password ? await bcrypt.hash(password, 12) : undefined;

  // Serializable so two admins cannot demote each other at the same moment.
  return db.$transaction(
    async (tx) => {
      const before = await tx.user.findUniqueOrThrow({ where: { id } });
      const losesAdmin =
        before.role === "ADMIN" && before.active && (data.role !== "ADMIN" || !data.active);
      if (losesAdmin) {
        const others = await tx.user.count({
          where: { role: "ADMIN", active: true, NOT: { id } },
        });
        if (others === 0) throw new AppError("LAST_ADMIN");
      }

      const user = await tx.user.update({
        where: { id },
        data: { ...data, passwordHash },
        select: publicFields,
      });
      await writeAudit(tx, {
        actorUserId,
        action: "user.update",
        entity: "User",
        entityId: id,
        meta: {
          role: user.role,
          departmentId: user.departmentId,
          active: user.active,
          passwordReset: Boolean(passwordHash),
        },
      });
      return user;
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}
