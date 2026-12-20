// Fills an empty database. Used by the seed command and by the public demo's nightly reset.
// Relative imports: the seed command runs this without the "@/" alias.
import type { Prisma, Role } from "@prisma/client";

import {
  buildDemoIncidents,
  buildDemoIndicatorValues,
  DEMO_MONTHS,
  previousMonths,
} from "./demo-data";
import { departments, incidentTypes, starterIndicators } from "./reference";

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

export async function seedDatabase(
  tx: Prisma.TransactionClient,
  options: { demo: boolean; publicDemo: boolean; passwordHash: string },
) {
  const { demo, publicDemo, passwordHash } = options;
  const now = new Date();

  await tx.hospital.create({
    data: {
      name: demo ? "Demo Hospital" : "My Hospital",
      // Only a database marked like this may be wiped by the demo reset.
      settings: publicDemo ? { publicDemo: true } : {},
    },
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
}
