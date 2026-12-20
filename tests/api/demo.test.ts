import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  hospital: { findFirst: vi.fn() },
  user: { create: vi.fn(), findUniqueOrThrow: vi.fn() },
  $queryRaw: vi.fn(),
  $executeRawUnsafe: vi.fn(),
  $transaction: vi.fn(),
}));
const seed = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db", () => ({ db }));
vi.mock("../../prisma/seed/seed", () => ({ seedDatabase: seed }));

import { GET } from "@/app/api/demo/reset/route";
import { createUser, updateUser } from "@/lib/services/users";

const reset = (token?: string) =>
  GET(
    new Request("http://test/api/demo/reset", {
      headers: token ? { authorization: `Bearer ${token}` } : {},
    }),
  );
const wiped = () => db.$executeRawUnsafe.mock.calls.length > 0;

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("DEMO_MODE", "true");
  vi.stubEnv("CRON_SECRET", "right-secret");
  db.$transaction.mockImplementation(async (work: (tx: typeof db) => unknown) => work(db));
  db.hospital.findFirst.mockResolvedValue({ settings: { publicDemo: true } });
  db.$queryRaw.mockResolvedValue([{ tablename: "Incident" }, { tablename: "User" }]);
});
afterEach(() => vi.unstubAllEnvs());

describe("nightly demo reset", () => {
  it("empties the tables and seeds them again", async () => {
    expect((await reset("right-secret")).status).toBe(200);
    expect(db.$executeRawUnsafe).toHaveBeenCalledWith(
      'TRUNCATE "Incident", "User" RESTART IDENTITY CASCADE',
    );
    expect(seed).toHaveBeenCalledWith(db, expect.objectContaining({ publicDemo: true }));
  });

  it.each([
    ["outside the demo", "DEMO_MODE", "false"],
    ["with no secret set", "CRON_SECRET", ""],
  ])("does not exist %s", async (_, name, value) => {
    vi.stubEnv(name, value);
    expect((await reset("right-secret")).status).toBe(404);
    expect(wiped()).toBe(false);
  });

  it.each([undefined, "wrong-secret"])("refuses the token %s", async (token) => {
    expect((await reset(token)).status).toBe(401);
    expect(wiped()).toBe(false);
  });

  it.each([{ settings: {} }, null])(
    "never wipes a database that was not seeded as a demo (%o)",
    async (hospital) => {
      db.hospital.findFirst.mockResolvedValue(hospital);
      expect((await reset("right-secret")).status).toBe(403);
      expect(wiped()).toBe(false);
      expect(seed).not.toHaveBeenCalled();
    },
  );
});

describe("in the demo", () => {
  it("visitors cannot add or change users", async () => {
    await expect(createUser("a", {})).rejects.toMatchObject({ code: "DEMO_LOCKED" });
    await expect(updateUser("a", "b", {})).rejects.toMatchObject({ code: "DEMO_LOCKED" });
    expect(db.$transaction).not.toHaveBeenCalled();
  });
});
