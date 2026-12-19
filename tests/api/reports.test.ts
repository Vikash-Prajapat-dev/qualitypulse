import type { Role } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

// The real services and routes run against a stand-in database.
const session = vi.hoisted(() => ({ user: null as null | { id: string; role: string } }));
const db = vi.hoisted(() => ({
  indicator: { findMany: vi.fn(), findUniqueOrThrow: vi.fn() },
  indicatorValue: { findMany: vi.fn(), findUnique: vi.fn(), upsert: vi.fn() },
  departmentPatientDays: { findUnique: vi.fn(), upsert: vi.fn() },
  department: { findMany: vi.fn() },
  incident: { findMany: vi.fn() },
  action: { findMany: vi.fn() },
  auditLog: { create: vi.fn(), findMany: vi.fn(), count: vi.fn() },
  $transaction: vi.fn(),
}));

vi.mock("@/lib/db", () => ({ db }));
vi.mock("@/lib/session", async () => {
  const { AppError } = await import("@/lib/errors");
  const { can } = await import("@/lib/permissions");
  return {
    authorize: async (permission: Parameters<typeof can>[1]) => {
      if (!session.user) throw new AppError("UNAUTHORIZED");
      if (!can(session.user.role as Role, permission)) throw new AppError("FORBIDDEN");
      return session.user;
    },
  };
});

import { GET as exportCsv } from "@/app/api/export/incidents.csv/route";
import { GET as getValues, POST as postValue } from "@/app/api/indicators/[id]/values/route";
import { GET as getReport } from "@/app/api/reports/[kind]/route";
import { saveMonth } from "@/lib/services/monthly";
import { listAuditLog } from "@/lib/services/reports";

const params = { params: Promise.resolve({ id: "ind1" }) };
const value = { month: "2026-01", numerator: 3, denominator: 600 };
const as = (role: Role) => (session.user = { id: "u1", role });
const values = () => getValues(new Request("http://test"), params);
const post = (body: unknown = value) =>
  postValue(
    new Request("http://test", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
    params,
  );
const report = (kind: string, query = "?month=2026-01") =>
  getReport(new Request(`http://test${query}`), { params: Promise.resolve({ kind }) });
const csv = () => exportCsv();
const logged = () => db.auditLog.create.mock.calls.map((call) => call[0].data);

const incident = {
  number: 7,
  reportedAt: new Date("2026-01-05T04:00:00Z"),
  occurredAt: new Date("2026-01-04T04:00:00Z"),
  severity: "MILD",
  status: "CLOSED",
  closedAt: new Date("2026-01-09T04:00:00Z"),
  anonymous: false,
  description: "=HYPERLINK(1)",
  department: { name: "ICU" },
  type: { name: "Fall" },
  owner: { name: "Asha" },
  investigation: { factors: ["people"], rootCause: "No checklist." },
};

beforeEach(() => {
  vi.clearAllMocks();
  session.user = null;
  db.$transaction.mockImplementation(async (work: (tx: typeof db) => unknown) => work(db));
  db.indicator.findMany.mockResolvedValue([]);
  db.indicator.findUniqueOrThrow.mockResolvedValue({ id: "ind1" });
  db.indicatorValue.findMany.mockResolvedValue([]);
  db.indicatorValue.findUnique.mockResolvedValue(null);
  db.departmentPatientDays.findUnique.mockResolvedValue(null);
  db.department.findMany.mockResolvedValue([]);
  db.incident.findMany.mockResolvedValue([]);
  db.action.findMany.mockResolvedValue([]);
  db.auditLog.findMany.mockResolvedValue([]);
  db.auditLog.count.mockResolvedValue(0);
});

const calls = [
  { name: "read values", run: () => values(), allowed: ["QUALITY", "ADMIN"] },
  { name: "save a value", run: () => post(), allowed: ["QUALITY", "ADMIN"] },
  { name: "incident report", run: () => report("incidents"), allowed: ["QUALITY", "MANAGEMENT"] },
  { name: "action report", run: () => report("actions"), allowed: ["QUALITY", "MANAGEMENT"] },
  { name: "scorecard", run: () => report("scorecard"), allowed: ["QUALITY", "MANAGEMENT"] },
  { name: "CSV export", run: () => csv(), allowed: ["QUALITY", "ADMIN"] },
];
const roles: (Role | null)[] = [null, "ADMIN", "QUALITY", "HOD", "MANAGEMENT"];

describe.each(calls)("API: $name", ({ run, allowed }) => {
  it.each(roles)("role %s", async (role) => {
    if (role) as(role);
    const expected = !role ? 401 : allowed.includes(role) ? 200 : 403;
    expect((await run()).status).toBe(expected);
    if (expected !== 200) {
      expect(db.indicatorValue.upsert).not.toHaveBeenCalled();
      expect(db.incident.findMany).not.toHaveBeenCalled();
    }
  });
});

describe("monthly values", () => {
  it("are logged with the figures they replace", async () => {
    as("QUALITY");
    const before = { numerator: 1, denominator: 500, note: null };
    db.indicatorValue.findUnique.mockResolvedValue(before);
    await post();
    expect(logged()[0]).toMatchObject({
      action: "indicatorValue.save",
      meta: { month: "2026-01", before, after: { numerator: 3, denominator: 600 } },
    });
  });

  it.each([
    { ...value, month: "2999-01" },
    { ...value, month: "January" },
    { ...value, numerator: -1 },
  ])("refuses %o", async (body) => {
    as("QUALITY");
    expect((await post(body)).status).toBe(400);
    expect(db.indicatorValue.upsert).not.toHaveBeenCalled();
  });

  it("writes and logs nothing when the figures have not changed", async () => {
    db.departmentPatientDays.findUnique.mockResolvedValue({ patientDays: 300 });
    const result = await saveMonth("u1", {
      month: "2026-01",
      values: [],
      patientDays: [{ departmentId: "d1", patientDays: 300 }],
    });
    expect(result).toEqual({ saved: 0 });
    expect(db.departmentPatientDays.upsert).not.toHaveBeenCalled();
    expect(db.auditLog.create).not.toHaveBeenCalled();
  });
});

describe("reports", () => {
  it("answers 404 for an unknown report and 400 for a bad month", async () => {
    as("QUALITY");
    expect((await report("payroll")).status).toBe(404);
    expect((await report("scorecard", "?month=soon")).status).toBe(400);
  });
});

describe("CSV export", () => {
  beforeEach(() => db.incident.findMany.mockResolvedValue([incident]));

  it.each<Role>(["QUALITY", "ADMIN"])("never asks for who reported it (%s)", async (role) => {
    as(role);
    await csv();
    const select = db.incident.findMany.mock.calls[0]![0].select;
    for (const field of ["reporter", "reporterId", "reporterContact", "patientRef", "photo"]) {
      expect(select).not.toHaveProperty(field);
    }
  });

  it("gives the quality team the text, with formulas made harmless", async () => {
    as("QUALITY");
    const response = await csv();
    expect(response.headers.get("content-disposition")).toContain("attachment");
    const text = await response.text();
    expect(text).toContain("root_cause,description");
    expect(text).toContain("'=HYPERLINK(1)");
    expect(logged()[0]).toMatchObject({ action: "export.incidents", meta: { rows: 1 } });
  });

  it("gives an admin no free text", async () => {
    as("ADMIN");
    await csv();
    const select = db.incident.findMany.mock.calls[0]![0].select;
    expect(select.description).toBe(false);
    expect(select.investigation.select.rootCause).toBe(false);
  });
});

describe("audit log viewer", () => {
  it("hides who reported an incident and what incident changes held", async () => {
    const entry = { id: "a", at: new Date(), entityId: "i1", actor: { name: "Nurse" } };
    db.auditLog.findMany.mockResolvedValue([
      { ...entry, action: "incident.create", entity: "Incident", meta: { anonymous: false } },
      { ...entry, action: "incident.update", entity: "Incident", meta: { note: "secret" } },
      { ...entry, action: "user.create", entity: "User", meta: { role: "HOD" } },
    ]);
    db.auditLog.count.mockResolvedValue(120);
    const { entries, pages } = await listAuditLog("abc");
    expect(entries.map((e) => [e.actor, e.meta])).toEqual([
      [null, null],
      ["Nurse", null],
      ["Nurse", { role: "HOD" }],
    ]);
    expect(pages).toBe(3);
  });
});
