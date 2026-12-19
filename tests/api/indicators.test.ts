import type { Role } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Who is signed in; the database and services are replaced so no server is needed.
const session = vi.hoisted(() => ({ user: null as null | { id: string; role: string } }));
const services = vi.hoisted(() => ({
  listIndicators: vi.fn(async () => []),
  createIndicator: vi.fn(async () => ({ id: "new" })),
  updateIndicator: vi.fn(async () => ({ id: "i1" })),
  importIndicators: vi.fn(async () => ({ added: 0, skipped: 6 })),
}));

vi.mock("@/lib/services/indicators", () => services);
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

import { PATCH } from "@/app/api/indicators/[id]/route";
import { POST as IMPORT } from "@/app/api/indicators/import/route";
import { GET, POST } from "@/app/api/indicators/route";

const json = (method: string) =>
  new Request("http://test/api/indicators", {
    method,
    headers: { "content-type": "application/json" },
    body: "{}",
  });

const calls = [
  { name: "list", ok: 200, run: () => GET() },
  { name: "create", ok: 201, run: () => POST(json("POST")) },
  { name: "update", ok: 200, run: () => PATCH(json("PATCH"), { params: Promise.resolve({ id: "i1" }) }) },
  { name: "import", ok: 200, run: () => IMPORT(json("POST")) },
];

const access: [Role | null, number | "ok"][] = [
  [null, 401],
  ["ADMIN", "ok"],
  ["QUALITY", "ok"],
  ["HOD", 403],
  ["MANAGEMENT", 403],
];

describe.each(calls)("indicator API: $name", ({ ok, run }) => {
  beforeEach(() => vi.clearAllMocks());

  it.each(access)("role %s gets %s", async (role, expected) => {
    session.user = role ? { id: "u1", role } : null;
    const response = await run();
    expect(response.status).toBe(expected === "ok" ? ok : expected);
    if (expected !== "ok") {
      expect((await response.json()).error.code).toBeTruthy();
      expect(Object.values(services).every((fn) => fn.mock.calls.length === 0)).toBe(true);
    }
  });
});

describe("indicator API input", () => {
  it("refuses a form post", async () => {
    session.user = { id: "u1", role: "ADMIN" };
    const response = await POST(new Request("http://test", { method: "POST", body: "name=x" }));
    expect(response.status).toBe(400);
  });
});
