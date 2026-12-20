// The public demo's nightly reset. It wipes the whole database, so it refuses unless
// DEMO_MODE is on and the database was seeded as a public demo.
import bcrypt from "bcryptjs";

import { db } from "@/lib/db";
import { DEMO_PASSWORD, isDemo } from "@/lib/demo";
import { AppError } from "@/lib/errors";

import { seedDatabase } from "../../../prisma/seed/seed";

export async function resetDemo() {
  if (!isDemo()) throw new AppError("NOT_FOUND");
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);

  // One transaction: if anything fails, the old demo data stays.
  await db.$transaction(
    async (tx) => {
      const hospital = await tx.hospital.findFirst({ select: { settings: true } });
      const settings = hospital?.settings as { publicDemo?: boolean } | null | undefined;
      if (settings?.publicDemo !== true) {
        throw new AppError("FORBIDDEN", "This database was not seeded as a public demo");
      }

      const tables = await tx.$queryRaw<{ tablename: string }[]>`
        SELECT tablename FROM pg_tables
        WHERE schemaname = current_schema() AND tablename <> '_prisma_migrations'`;
      // Table names come from the database itself, never from a request.
      const list = tables.map((t) => `"${t.tablename}"`).join(", ");
      // TRUNCATE, because incidents and the audit log refuse row deletes.
      await tx.$executeRawUnsafe(`TRUNCATE ${list} RESTART IDENTITY CASCADE`);

      await seedDatabase(tx, { demo: true, publicDemo: true, passwordHash });
    },
    { maxWait: 10_000, timeout: 55_000 },
  );
}
