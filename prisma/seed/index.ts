import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";

import { DEMO_PASSWORD, isDemo } from "../../src/lib/demo";
import { seedDatabase } from "./seed";

const db = new PrismaClient();

async function main() {
  // Seeding twice would duplicate incidents, which can never be deleted.
  if ((await db.user.count()) > 0) {
    console.log("Database already has users: nothing to seed.");
    return;
  }

  // The public demo always has sample data, and a password everyone is told.
  const publicDemo = isDemo();
  const demo = publicDemo || process.env.SEED_DEMO !== "false";
  const password = publicDemo
    ? DEMO_PASSWORD
    : process.env.SEED_PASSWORD || randomBytes(9).toString("base64url");
  if (password.length < 8) throw new Error("SEED_PASSWORD must be at least 8 characters.");
  const passwordHash = await bcrypt.hash(password, 12);

  // One transaction: a failed seed leaves the database empty and can be re-run.
  await db.$transaction((tx) => seedDatabase(tx, { demo, publicDemo, passwordHash }), {
    timeout: 120_000,
  });

  console.log(demo ? "Seeded invented demo data." : "Seeded starter lists and one admin.");
  if (demo) {
    console.log("Logins (from Phase 2): admin 9000000001, quality 9000000002,");
    console.log("management 9000000003, department heads 9000000010-9000000015.");
  } else {
    console.log("Admin login (from Phase 2): 9000000001");
  }
  console.log(
    publicDemo
      ? `Public demo: the password is ${DEMO_PASSWORD}`
      : process.env.SEED_PASSWORD
      ? "Password: the SEED_PASSWORD you set."
      : `Password (shown only once, save it): ${password}`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
