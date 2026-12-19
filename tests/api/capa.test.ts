import type { Role } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

// The real services and routes run against a stand-in database.
const session = vi.hoisted(() => ({
  user: null as null | { id: string; role: string; departmentId: string | null },
}));
const db = vi.hoisted(() => ({
  incident: { findFirst: vi.fn(), update: vi.fn() },
  investigation: { findUnique: vi.fn(), upsert: vi.fn() },
  action: { findFirst: vi.fn(), create: vi.fn(), update: vi.fn(), findMany: vi.fn() },
  auditLog: { create: vi.fn(), findMany: vi.fn() },
  user: { findFirst: vi.fn() },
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

import { PATCH, POST } from "@/app/api/incidents/[id]/actions/route";
import { PUT } from "@/app/api/incidents/[id]/investigation/route";
import { getTimeline } from "@/lib/services/capa";

const params = { params: Promise.resolve({ id: "i1" }) };
const request = (method: string, body: unknown) =>
  new Request("http://test", {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

const investigation = { factors: ["people"], fiveWhys: "Because.", rootCause: "No checklist." };
const newAction = { text: "Add a checklist", ownerId: "u2", dueDate: "2099-01-01" };
const action = (change = {}) => ({
  status: "OPEN",
  text: "Add a checklist",
  ownerId: "u1",
  dueDate: new Date("2099-01-01"),
  incident: { status: "ACTION_PENDING", departmentId: "d1" },
  ...change,
});

const put = (body: unknown = investigation) => PUT(request("PUT", body), params);
const post = (body: unknown = newAction) => POST(request("POST", body), params);
const patch = (body: object) => PATCH(request("PATCH", { actionId: "a1", ...body }), params);
const code = async (response: Response) => (await response.json()).error.code;
const as = (role: Role, id = "u1") => (session.user = { id, role, departmentId: "d1" });
const logged = () => db.auditLog.create.mock.calls.map((call) => call[0].data);
const writes = () => [db.investigation.upsert, db.action.create, db.action.update];

beforeEach(() => {
  vi.clearAllMocks();
  session.user = null;
  db.$transaction.mockImplementation(async (work: (tx: typeof db) => unknown) => work(db));
  db.incident.findFirst.mockResolvedValue({ status: "INVESTIGATING" });
  db.action.findFirst.mockResolvedValue(action());
  db.action.create.mockResolvedValue({ id: "a1" });
  db.user.findFirst.mockResolvedValue({ id: "u2" });
});

const calls = [
  { name: "save investigation", ok: 200, run: () => put(), allowed: ["QUALITY"] },
  { name: "add action", ok: 201, run: () => post(), allowed: ["QUALITY"] },
  { name: "mark done", ok: 200, run: () => patch({ status: "DONE" }), allowed: ["QUALITY", "HOD"] },
];
const roles: (Role | null)[] = [null, "ADMIN", "QUALITY", "HOD", "MANAGEMENT"];

describe.each(calls)("API: $name", ({ ok, run, allowed }) => {
  it.each(roles)("role %s", async (role) => {
    if (role) as(role);
    const expected = !role ? 401 : allowed.includes(role) ? ok : 403;
    expect((await run()).status).toBe(expected);
    if (expected !== ok) expect(writes().every((fn) => fn.mock.calls.length === 0)).toBe(true);
  });
});

describe("investigation", () => {
  it("is logged with what was there before", async () => {
    as("QUALITY");
    db.investigation.findUnique.mockResolvedValue({ factors: [], fiveWhys: "", rootCause: "" });
    await put();
    expect(logged()[0]).toMatchObject({
      action: "investigation.save",
      meta: { before: { rootCause: "" }, after: { rootCause: "No checklist." } },
    });
  });

  it.each([
    ["NEW", "NOT_AT_THIS_STAGE"],
    ["CLOSED", "INCIDENT_CLOSED"],
  ])("cannot be saved when the incident is %s", async (status, expected) => {
    as("QUALITY");
    db.incident.findFirst.mockResolvedValue({ status });
    expect(await code(await put())).toBe(expected);
    expect(db.investigation.upsert).not.toHaveBeenCalled();
  });

  it("refuses an unknown cause tag", async () => {
    as("QUALITY");
    expect((await put({ ...investigation, factors: ["luck"] })).status).toBe(400);
  });
});

describe("corrective actions", () => {
  it.each([
    ["a past due date", { dueDate: "2000-01-01" }, "PAST_DUE_DATE"],
    ["an impossible date", { dueDate: "2099-02-31" }, "BAD_REQUEST"],
    ["a status chosen up front", { status: "VERIFIED" }, "BAD_REQUEST"],
  ])("refuses %s", async (_, change, expected) => {
    as("QUALITY");
    expect(await code(await post({ ...newAction, ...change }))).toBe(expected);
    expect(db.action.create).not.toHaveBeenCalled();
  });

  it("can only be added while the incident is being worked on", async () => {
    as("QUALITY");
    db.incident.findFirst.mockResolvedValue({ status: "VERIFYING" });
    expect(await code(await post())).toBe("NOT_AT_THIS_STAGE");
  });

  it("needs an owner who can do the work", async () => {
    as("QUALITY");
    db.user.findFirst.mockResolvedValue(null);
    expect(await code(await post())).toBe("OWNER_INVALID");
  });

  it("is dated when marked done", async () => {
    as("HOD");
    await patch({ status: "DONE" });
    expect(db.action.update.mock.calls[0]![0].data.doneOn).toBeInstanceOf(Date);
    expect(logged()[0]).toMatchObject({ actorUserId: "u1", action: "action.done" });
  });

  it("cannot be verified without a note", async () => {
    as("QUALITY");
    db.action.findFirst.mockResolvedValue(action({ status: "DONE" }));
    expect((await patch({ status: "VERIFIED" })).status).toBe(400);
    expect((await patch({ status: "VERIFIED", verificationNote: "   " })).status).toBe(400);
    expect(db.action.update).not.toHaveBeenCalled();

    const ok = await patch({ status: "VERIFIED", verificationNote: "Checked on the ward." });
    expect(ok.status).toBe(200);
    expect(db.action.update.mock.calls[0]![0].data.verificationNote).toBe("Checked on the ward.");
  });

  it("sends an incident back to waiting when reopened during checking", async () => {
    as("QUALITY");
    db.action.findFirst.mockResolvedValue(
      action({ status: "DONE", incident: { status: "VERIFYING", departmentId: "d1" } }),
    );
    await patch({ status: "OPEN" });
    expect(db.action.update.mock.calls[0]![0].data).toMatchObject({ doneOn: null });
    expect(db.incident.update.mock.calls[0]![0].data).toEqual({ status: "ACTION_PENDING" });
    expect(logged().map((e) => e.action)).toEqual(["action.reopen", "incident.update"]);
  });

  it("does not let a head mark a colleague's action, or edit their own", async () => {
    as("HOD", "u9");
    expect((await patch({ status: "DONE" })).status).toBe(403);
    as("HOD", "u1");
    expect((await patch({ dueDate: "2099-12-01" })).status).toBe(403);
    expect(db.action.update).not.toHaveBeenCalled();
  });

  it("hides another department's action from a head who does not own it", async () => {
    as("HOD", "u9");
    db.action.findFirst.mockResolvedValue(
      action({ incident: { status: "ACTION_PENDING", departmentId: "d2" } }),
    );
    expect((await patch({ status: "DONE" })).status).toBe(404);
  });

  it("lets a head finish their own action on another department's incident", async () => {
    as("HOD", "u1");
    db.action.findFirst.mockResolvedValue(
      action({ incident: { status: "ACTION_PENDING", departmentId: "d2" } }),
    );
    expect((await patch({ status: "DONE" })).status).toBe(200);
  });

  it("is frozen once the incident is closed", async () => {
    as("QUALITY");
    db.action.findFirst.mockResolvedValue(
      action({ status: "VERIFIED", incident: { status: "CLOSED", departmentId: "d1" } }),
    );
    expect(await code(await patch({ status: "OPEN" }))).toBe("INCIDENT_CLOSED");
  });

  it("refuses a status change mixed with an edit", async () => {
    as("QUALITY");
    expect((await patch({ status: "DONE", text: "Something else" })).status).toBe(400);
  });
});

describe("timeline", () => {
  it("never reads the entry that names the reporter", async () => {
    db.incident.findFirst.mockResolvedValue({
      occurredAt: new Date("2026-01-01T08:00:00Z"),
      reportedAt: new Date("2026-01-01T09:00:00Z"),
      closedAt: null,
      actions: [{ id: "a1", text: "Add a checklist" }],
    });
    db.auditLog.findMany.mockResolvedValue([
      {
        action: "action.create",
        at: new Date("2026-01-02T09:00:00Z"),
        meta: { actionId: "a1" },
        actor: { name: "Quality" },
      },
    ]);
    const events = await getTimeline({ id: "u1", role: "HOD", departmentId: "d1" }, "i1");

    expect(db.auditLog.findMany.mock.calls[0]![0].where.action).toEqual({ not: "incident.create" });
    expect(events.map((e) => [e.kind, e.actor, e.text])).toEqual([
      ["occurred", null, undefined],
      ["reported", null, undefined],
      ["action.create", "Quality", "Add a checklist"],
    ]);
    expect(db.incident.findFirst.mock.calls[0]![0].where.AND[1]).toEqual({ departmentId: "d1" });
  });
});
