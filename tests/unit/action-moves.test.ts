import type { ActionStatus, IncidentStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";

import { canAddActions, checkActionMove } from "@/lib/actions";
import { STATUSES } from "@/lib/incident-status";

const all: ActionStatus[] = ["OPEN", "DONE", "VERIFIED"];
const allowed = ["OPEN>DONE", "DONE>VERIFIED", "DONE>OPEN", "VERIFIED>OPEN"];
const pairs = all.flatMap((from) => all.map((to) => [from, to] as const));

describe("action moves", () => {
  it.each(pairs)("quality coordinator, %s to %s", (from, to) => {
    const expected = allowed.includes(`${from}>${to}`) ? null : "INVALID_MOVE";
    expect(checkActionMove(from, to, { role: "QUALITY", isOwner: false })).toBe(expected);
  });

  it("lets a department head mark only their own action done", () => {
    expect(checkActionMove("OPEN", "DONE", { role: "HOD", isOwner: true })).toBeNull();
    expect(checkActionMove("OPEN", "DONE", { role: "HOD", isOwner: false })).toBe("FORBIDDEN");
  });

  it.each([
    ["DONE", "VERIFIED"],
    ["DONE", "OPEN"],
    ["VERIFIED", "OPEN"],
  ] as const)("keeps %s to %s for the quality team", (from, to) => {
    expect(checkActionMove(from, to, { role: "HOD", isOwner: true })).toBe("FORBIDDEN");
  });

  it.each(["ADMIN", "MANAGEMENT"] as const)("%s may not move actions", (role) => {
    expect(checkActionMove("OPEN", "DONE", { role, isOwner: true })).toBe("FORBIDDEN");
  });
});

describe("adding actions", () => {
  const open: IncidentStatus[] = ["INVESTIGATING", "ACTION_PENDING"];
  it.each(STATUSES)("at %s", (status) => {
    expect(canAddActions(status)).toBe(open.includes(status));
  });
});
