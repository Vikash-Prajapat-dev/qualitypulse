import { redirect } from "next/navigation";
import { cache } from "react";

import { auth, passwordVersion } from "@/auth";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { can, type Permission } from "@/lib/permissions";

// Reads the user from the database on every request, so deactivation, role
// changes and password resets apply immediately rather than at next login.
export const getCurrentUser = cache(async () => {
  const session = (await auth()) as { userId?: string; pv?: string } | null;
  if (!session?.userId) return null;

  const user = await db.user.findUnique({
    where: { id: session.userId },
    select: {
      id: true,
      name: true,
      role: true,
      departmentId: true,
      active: true,
      passwordHash: true,
    },
  });
  if (!user?.active || passwordVersion(user.passwordHash) !== session.pv) return null;

  const { passwordHash: _, active: __, ...safe } = user;
  return safe;
});

// For server actions and API routes.
export async function authorize(permission: Permission) {
  const user = await getCurrentUser();
  if (!user) throw new AppError("UNAUTHORIZED", "Sign in first");
  if (!can(user.role, permission)) throw new AppError("FORBIDDEN", "Your role cannot do this");
  return user;
}

export async function requireUser() {
  return (await getCurrentUser()) ?? redirect("/login");
}

// For pages.
export async function requirePage(permission: Permission) {
  const user = await requireUser();
  if (!can(user.role, permission)) redirect("/dashboard?denied=1");
  return user;
}
