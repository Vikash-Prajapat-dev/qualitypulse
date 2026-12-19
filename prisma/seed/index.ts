import { PrismaClient, type Role } from "@prisma/client";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";

import {
  buildDemoIncidents,
  buildDemoIndicatorValues,
  DEMO_MONTHS,
  previousMonths,
} from "./demo-data";
import { departments, incidentTypes, starterIndicators } from "./reference";

const db = new PrismaClient();

const demoUsers: { name: string; phone: string; role: Role; department?: string }[] = [
  { name: "Demo Admin", phone: "9000000001", role: "ADMIN" },
  { name: "Demo Quality Coordinator", phone: "9000000002", role: "QUALITY" },
  { name: "Demo Management", phone: "9000000003", role: "MANAGEMENT" },
  ...departments.map((department, i) => ({
    name: `Demo Head, ${department}`,
    phone: `900000001${i}`,
    role: "HOD" as const,
    department,
  })),
];

async function main() {
  // Seeding twice would duplicate incidents, which can never be deleted.
  if ((await db.user.count()) > 0) {
    console.log("Database already has users: nothing to seed.");
    return;
  }

  const demo = process.env.SEED_DEMO !== "false";
  const password = process.env.SEED_PASSWORD || randomBytes(9).toString("base64url");
  if (password.length < 8) throw new Error("SEED_PASSWORD must be at least 8 characters.");
  const passwordHash = await bcrypt.hash(password, 12);
  const now = new Date();

  // One transaction: a failed seed leaves the database empty and can be re-run.
  await db.$transaction(
    async (tx) => {
      await tx.hospital.create({
        data: { name: demo ? "Demo Hospital" : "My Hospital" },
      });
      await tx.incidentType.createMany({ data: incidentTypes.map((name) => ({ name })) });
      await tx.indicator.createMany({ data: starterIndicators });

      if (!demo) {
        await tx.user.create({
          data: { name: "Admin", phone: "9000000001", role: "ADMIN", passwordHash },
        });
        return;
      }

      await tx.department.createMany({ data: departments.map((name) => ({ name })) });
      const departmentIds = new Map(
        (await tx.department.findMany()).map((d) => [d.name, d.id]),
      );
      const typeIds = new Map((await tx.incidentType.findMany()).map((t) => [t.name, t.id]));

      await tx.user.createMany({
        data: demoUsers.map(({ department, ...user }) => ({
          ...user,
          passwordHash,
          departmentId: department ? departmentIds.get(department) : null,
        })),
      });
      const users = await tx.user.findMany();
      const quality = users.find((u) => u.role === "QUALITY")!;
      const hodByDepartment = new Map(
        users.filter((u) => u.role === "HOD").map((u) => [u.departmentId, u.id]),
      );

      for (const incident of buildDemoIncidents(now)) {
        const departmentId = departmentIds.get(incident.departmentName)!;
        const ownerId = hodByDepartment.get(departmentId)!;
        const { typeName, departmentName: _, investigation, actions, ...fields } = incident;

        await tx.incident.create({
          data: {
            ...fields,
            departmentId,
            typeId: typeIds.get(typeName)!,
            ownerId: incident.status === "NEW" ? null : quality.id,
            investigation: investigation
              ? { create: { ...investigation, updatedById: quality.id } }
              : undefined,
            actions: { create: actions.map((action) => ({ ...action, ownerId })) },
          },
        });
      }

      const months = previousMonths(now, DEMO_MONTHS);
      await tx.departmentPatientDays.createMany({
        data: departments.flatMap((name, i) =>
          months.map((month, m) => ({
            departmentId: departmentIds.get(name)!,
            month,
            patientDays: 300 + i * 60 + (m % 4) * 15,
            enteredById: quality.id,
          })),
        ),
      });

      const indicatorIds = new Map((await tx.indicator.findMany()).map((i) => [i.code, i.id]));
      await tx.indicatorValue.createMany({
        data: buildDemoIndicatorValues(now).map(({ code, ...value }) => ({
          ...value,
          indicatorId: indicatorIds.get(code)!,
          enteredById: quality.id,
        })),
      });
      await tx.auditLog.create({
        data: { action: "seed.demo", entity: "Hospital", entityId: "demo" },
      });
    },
    { timeout: 120_000 },
  );

  console.log(demo ? "Seeded invented demo data." : "Seeded starter lists and one admin.");
  if (demo) {
    console.log("Logins (from Phase 2): admin 9000000001, quality 9000000002,");
    console.log("management 9000000003, department heads 9000000010-9000000015.");
  } else {
    console.log("Admin login (from Phase 2): 9000000001");
  }
  console.log(
    process.env.SEED_PASSWORD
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
