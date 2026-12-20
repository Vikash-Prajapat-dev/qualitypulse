import type { Role } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

// The real services and routes run against a stand-in database.
const session = vi.hoisted(() => ({
  user: null as null | { id: string; role: string; departmentId: string | null },
  reads: 0,
}));
const db = vi.hoisted(() => ({
  department: { findUnique: vi.fn() },
  incidentType: { findFirst: vi.fn() },
  incident: {
    create: vi.fn(),
    update: vi.fn(),
    findFirst: vi.fn(),
    findMany: vi.fn(),
    count: vi.fn(),
  },
  incidentPhoto: { create: vi.fn(), findFirst: vi.fn() },
  auditLog: { create: vi.fn() },
  user: { findFirst: vi.fn() },
  $transaction: vi.fn(),
}));

// The route reads this once, on import. CI raises it for the browser tests, so pin the default.
vi.hoisted(() => {
  delete process.env.REPORT_LIMIT_PER_HOUR;
});

vi.mock("@/lib/db", () => ({ db }));
vi.mock("@/lib/session", async () => {
  const { AppError } = await import("@/lib/errors");
  const { can } = await import("@/lib/permissions");
  return {
    getCurrentUser: async () => {
      session.reads += 1;
      return session.user;
    },
    authorize: async (permission: Parameters<typeof can>[1]) => {
      if (!session.user) throw new AppError("UNAUTHORIZED");
      if (!can(session.user.role as Role, permission)) throw new AppError("FORBIDDEN");
      return session.user;
    },
  };
});

import { GET as PHOTO } from "@/app/api/incidents/[id]/photo/route";
import { GET as ONE, PATCH } from "@/app/api/incidents/[id]/route";
import { GET as LIST } from "@/app/api/incidents/route";
import { POST as REPORT } from "@/app/api/public/incidents/route";

const report = {
  description: "Patient slipped near the bed.",
  departmentId: "d1",
  typeId: "t1",
  severity: "MINOR",
  occurredAt: "2026-03-01T10:00:00.000Z",
  anonymous: false,
  contact: "ext 204",
};

let address = 0;
const send = (body: unknown, ip = `10.0.0.${++address}`) =>
  REPORT(
    new Request("http://test/api/public/incidents", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": ip },
      body: JSON.stringify(body),
    }),
  );

const patch = (body: unknown) =>
  PATCH(
    new Request("http://test/api/incidents/i1", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ id: "i1" }) },
  );

const params = { params: Promise.resolve({ id: "i1" }) };
const stored = () => ({
  status: "INVESTIGATING",
  ownerId: "q1",
  severity: "MINOR",
  typeId: "t1",
  departmentId: "d1",
  actions: [{ status: "OPEN" }],
});

beforeEach(() => {
  vi.clearAllMocks();
  session.user = null;
  session.reads = 0;
  db.$transaction.mockImplementation(async (work: (tx: typeof db) => unknown) => work(db));
  db.department.findUnique.mockResolvedValue({ id: "d1" });
  db.incidentType.findFirst.mockResolvedValue({ id: "t1" });
  db.incident.create.mockResolvedValue({ id: "i1", number: 61 });
  db.incident.findFirst.mockResolvedValue(stored());
  db.incident.findMany.mockResolvedValue([]);
  db.incident.count.mockResolvedValue(0);
  db.incidentPhoto.findFirst.mockResolvedValue({ data: new Uint8Array([1]) });
  db.user.findFirst.mockResolvedValue({ id: "u2" });
});

const created = () => db.incident.create.mock.calls[0]![0].data;
const audit = () => db.auditLog.create.mock.calls[0]![0].data;

describe("public report", () => {
  it("needs no sign-in", async () => {
    const response = await send(report);
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ number: 61 });
    expect(created()).toMatchObject({ reporterUserId: null, reporterContact: "ext 204" });
  });

  it("attaches a signed-in reporter who did not ask to be anonymous", async () => {
    session.user = { id: "u9", role: "HOD", departmentId: "d1" };
    await send(report);
    expect(created().reporterUserId).toBe("u9");
    expect(audit().actorUserId).toBe("u9");
  });

  it("stores no identity and no IP address for an anonymous report", async () => {
    session.user = { id: "u9", role: "HOD", departmentId: "d1" };
    await send({ ...report, anonymous: true }, "203.0.113.7");
    expect(session.reads).toBe(0);
    expect(created()).toMatchObject({ reporterUserId: null, reporterContact: null });
    expect(audit().actorUserId).toBeNull();
    const everything = JSON.stringify([db.incident.create.mock.calls, db.auditLog.create.mock.calls]);
    expect(everything).not.toContain("203.0.113.7");
    expect(everything).not.toContain("u9");
    expect(everything).not.toContain("ext 204");
  });

  it("allows 5 reports an hour from one address", async () => {
    const statuses = [];
    for (let i = 0; i < 6; i++) statuses.push((await send(report, "198.51.100.1")).status);
    expect(statuses).toEqual([201, 201, 201, 201, 201, 429]);
    expect((await send(report, "198.51.100.2")).status).toBe(201);
  });

  it("does not count a mistyped report against the limit", async () => {
    for (let i = 0; i < 6; i++) await send({ ...report, description: "" }, "198.51.100.3");
    expect((await send(report, "198.51.100.3")).status).toBe(201);
  });

  it.each([
    ["a name as patient reference", { patientRef: "Asha Rao" }],
    ["a time in the future", { occurredAt: "2099-01-01T00:00:00.000Z" }],
    ["an unknown severity", { severity: "HUGE" }],
    ["a status chosen by the reporter", { description: "x" }],
  ])("refuses %s", async (_, change) => {
    expect((await send({ ...report, ...change })).status).toBe(400);
    expect(db.incident.create).not.toHaveBeenCalled();
  });

  it("ignores extra fields such as status or owner", async () => {
    await send({ ...report, status: "CLOSED", ownerId: "x", reporterUserId: "x" });
    expect(created()).not.toHaveProperty("status");
    expect(created()).not.toHaveProperty("ownerId");
    expect(created().reporterUserId).toBeNull();
  });

  it("refuses a photo that is not a JPEG", async () => {
    const photo = Buffer.from("<svg onload=alert(1)>").toString("base64");
    const response = await send({ ...report, photo });
    expect((await response.json()).error.code).toBe("BAD_PHOTO");
    expect(db.incident.create).not.toHaveBeenCalled();
  });

  it("refuses an oversized request", async () => {
    expect((await send({ ...report, photo: "A".repeat(2_000_000) })).status).toBe(400);
  });
});

const calls = [
  { name: "list", run: () => LIST(new Request("http://test/api/incidents")) },
  { name: "read", run: () => ONE(new Request("http://test"), params) },
  { name: "photo", run: () => PHOTO(new Request("http://test"), params) },
  { name: "update", run: () => patch({ status: "ACTION_PENDING" }), writes: true },
];
const access: [Role | null, number, number][] = [
  // role, reading, writing
  [null, 401, 401],
  ["ADMIN", 403, 403],
  ["QUALITY", 200, 200],
  ["HOD", 200, 200],
  ["MANAGEMENT", 200, 403],
];

describe.each(calls)("incident API: $name", ({ run, writes }) => {
  it.each(access)("role %s", async (role, read, write) => {
    session.user = role ? { id: "u1", role, departmentId: "d1" } : null;
    const expected = writes ? write : read;
    expect((await run()).status).toBe(expected);
    if (expected !== 200) expect(db.incident.update).not.toHaveBeenCalled();
  });
});

describe("incident rules", () => {
  const as = (role: Role) => (session.user = { id: "u1", role, departmentId: "d1" });
  const code = async (response: Response) => (await response.json()).error.code;

  it("limits a department head to their own department", async () => {
    as("HOD");
    await LIST(new Request("http://test/api/incidents?departmentId=d2"));
    await ONE(new Request("http://test"), params);
    await PHOTO(new Request("http://test"), params);
    expect(db.incident.findMany.mock.calls[0]![0].where.AND[0]).toEqual({ departmentId: "d1" });
    expect(db.incident.findFirst.mock.calls[0]![0].where.AND[1]).toEqual({ departmentId: "d1" });
    expect(db.incidentPhoto.findFirst.mock.calls[0]![0].where.incident).toEqual({
      departmentId: "d1",
    });
  });

  it.each(["HOD", "MANAGEMENT"] as Role[])("hides the reporter from %s", async (role) => {
    as(role);
    await ONE(new Request("http://test"), params);
    const { select } = db.incident.findFirst.mock.calls[0]![0];
    expect(select.reporter).toBe(false);
    expect(select.reporterContact).toBe(false);
  });

  it("does not let a department head triage or assign", async () => {
    as("HOD");
    expect((await patch({ ownerId: "u1" })).status).toBe(403);
    expect((await patch({ severity: "NEAR_MISS" })).status).toBe(403);
    expect(db.incident.update).not.toHaveBeenCalled();
  });

  it("logs a change with before and after", async () => {
    as("QUALITY");
    await patch({ severity: "MAJOR", ownerId: "u2" });
    expect(audit()).toMatchObject({
      actorUserId: "u1",
      action: "incident.update",
      meta: { severity: ["MINOR", "MAJOR"], ownerId: ["q1", "u2"] },
    });
  });

  it("refuses to close with an open action", async () => {
    as("QUALITY");
    db.incident.findFirst.mockResolvedValue({ ...stored(), status: "VERIFYING" });
    expect(await code(await patch({ status: "CLOSED" }))).toBe("OPEN_ACTIONS");
    expect(db.incident.update).not.toHaveBeenCalled();
  });

  it("stamps the closing time and clears it on reopening", async () => {
    as("QUALITY");
    db.incident.findFirst.mockResolvedValue({
      ...stored(),
      status: "VERIFYING",
      actions: [{ status: "VERIFIED" }],
    });
    await patch({ status: "CLOSED" });
    expect(db.incident.update.mock.calls[0]![0].data.closedAt).toBeInstanceOf(Date);

    db.incident.findFirst.mockResolvedValue({ ...stored(), status: "CLOSED" });
    expect(await code(await patch({ severity: "MAJOR" }))).toBe("INCIDENT_CLOSED");
    await patch({ status: "INVESTIGATING" });
    expect(db.incident.update.mock.calls[1]![0].data.closedAt).toBeNull();
  });

  it("refuses an owner who cannot work on it", async () => {
    as("QUALITY");
    db.user.findFirst.mockResolvedValue(null);
    expect(await code(await patch({ ownerId: "u5" }))).toBe("OWNER_INVALID");
  });

  it("keeps an owner while the incident is being worked on", async () => {
    as("QUALITY");
    expect(await code(await patch({ ownerId: null }))).toBe("NEEDS_OWNER");
  });
});
