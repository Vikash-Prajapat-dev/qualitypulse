import type { ActionStatus, IncidentStatus, Role } from "@prisma/client";
import { describe, expect, it } from "vitest";

import { STATUSES, canRoleMove, checkMove, nextStatuses } from "@/lib/incident-status";

const owner = "u1";
const actions = (...list: ActionStatus[]) => list.map((status) => ({ status }));

// Every move that exists. Anything not listed here must be refused.
const moves: [IncidentStatus, IncidentStatus][] = [
  ["NEW", "TRIAGED"],
  ["TRIAGED", "INVESTIGATING"],
  ["INVESTIGATING", "ACTION_PENDING"],
  ["ACTION_PENDING", "VERIFYING"],
  ["ACTION_PENDING", "INVESTIGATING"], // the cause needs another look
  ["VERIFYING", "CLOSED"],
  ["VERIFYING", "ACTION_PENDING"], // the check failed
  ["CLOSED", "INVESTIGATING"], // reopened
];

const everyPair = STATUSES.flatMap((from) => STATUSES.map((to) => [from, to] as const));
const listed = (from: IncidentStatus, to: IncidentStatus) =>
  moves.some(([f, t]) => f === from && t === to);

describe("status moves", () => {
  it.each(everyPair)("%s to %s", (from, to) => {
    // Everything the move could need is in place.
    const result = checkMove(from, to, { ownerId: owner, actions: actions("VERIFIED") });
    expect(result).toBe(listed(from, to) ? null : "INVALID_MOVE");
  });

  it("lists the moves open from a status", () => {
    expect(nextStatuses("NEW")).toEqual(["TRIAGED"]);
    expect(nextStatuses("VERIFYING")).toEqual(["CLOSED", "ACTION_PENDING"]);
  });

  it("triage needs no owner", () => {
    expect(checkMove("NEW", "TRIAGED", { ownerId: null, actions: [] })).toBeNull();
  });

  it.each(moves.filter(([, to]) => !["NEW", "TRIAGED"].includes(to)))(
    "%s to %s needs an owner",
    (from, to) => {
      expect(checkMove(from, to, { ownerId: null, actions: actions("VERIFIED") })).toBe(
        "NEEDS_OWNER",
      );
    },
  );

  it("cannot be verified without an action", () => {
    expect(checkMove("ACTION_PENDING", "VERIFYING", { ownerId: owner, actions: [] })).toBe(
      "NEEDS_ACTION",
    );
  });

  it("cannot be verified while an action is open", () => {
    const context = { ownerId: owner, actions: actions("DONE", "OPEN") };
    expect(checkMove("ACTION_PENDING", "VERIFYING", context)).toBe("OPEN_ACTIONS");
  });

  it.each([
    [actions(), "NEEDS_ACTION"],
    [actions("OPEN"), "OPEN_ACTIONS"],
    [actions("VERIFIED", "OPEN"), "OPEN_ACTIONS"],
    [actions("VERIFIED", "DONE"), "UNVERIFIED_ACTIONS"],
    [actions("VERIFIED", "VERIFIED"), null],
  ])("closing with %j gives %s", (list, expected) => {
    expect(checkMove("VERIFYING", "CLOSED", { ownerId: owner, actions: list })).toBe(expected);
  });
});

describe("who may move an incident", () => {
  it.each(moves)("the quality coordinator may move %s to %s", (from, to) => {
    expect(canRoleMove("QUALITY", from, to)).toBe(true);
  });

  const headMoves = [
    "INVESTIGATING>ACTION_PENDING",
    "ACTION_PENDING>INVESTIGATING",
    "ACTION_PENDING>VERIFYING",
  ];
  it.each(moves)("department head, %s to %s", (from, to) => {
    expect(canRoleMove("HOD", from, to)).toBe(headMoves.includes(`${from}>${to}`));
  });

  it.each(["ADMIN", "MANAGEMENT"] as Role[])("%s may not move anything", (role) => {
    expect(moves.some(([from, to]) => canRoleMove(role, from, to))).toBe(false);
  });
});
