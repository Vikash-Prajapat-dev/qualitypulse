import { describe, expect, it } from "vitest";

import { daysOverdue, isDueThisWeek, isOverdue, reminderLists } from "@/lib/actions";
import { todayInIndia } from "@/lib/dates";

const today = "2026-03-10";
const day = (value: string) => new Date(`${value}T00:00:00.000Z`);
const open = (due: string) => ({ status: "OPEN" as const, dueDate: day(due) });

describe("today", () => {
  it("is the date in India, not in UTC", () => {
    expect(todayInIndia(new Date("2026-03-09T18:29:00Z"))).toBe("2026-03-09");
    expect(todayInIndia(new Date("2026-03-09T18:30:00Z"))).toBe("2026-03-10");
  });
});

describe("overdue actions", () => {
  it("is overdue from the day after the due date", () => {
    expect(isOverdue(open("2026-03-09"), today)).toBe(true);
    expect(isOverdue(open("2026-03-10"), today)).toBe(false);
    expect(isOverdue(open("2026-03-11"), today)).toBe(false);
  });

  it.each(["DONE", "VERIFIED"] as const)("never counts a %s action", (status) => {
    const action = { status, dueDate: day("2026-01-01") };
    expect(isOverdue(action, today)).toBe(false);
    expect(isDueThisWeek(action, today)).toBe(false);
    expect(daysOverdue(action, today)).toBe(0);
  });

  it("counts whole days, across months and leap years", () => {
    expect(daysOverdue(open("2026-03-09"), today)).toBe(1);
    expect(daysOverdue(open("2026-02-28"), today)).toBe(10);
    expect(daysOverdue(open("2028-02-28"), "2028-03-01")).toBe(2);
    expect(daysOverdue(open("2026-03-20"), today)).toBe(0);
  });
});

describe("due this week", () => {
  it("covers today and the next six days", () => {
    expect(isDueThisWeek(open("2026-03-09"), today)).toBe(false);
    expect(isDueThisWeek(open("2026-03-10"), today)).toBe(true);
    expect(isDueThisWeek(open("2026-03-16"), today)).toBe(true);
    expect(isDueThisWeek(open("2026-03-17"), today)).toBe(false);
  });

  it("splits a list, most urgent first", () => {
    const list = [open("2026-03-12"), open("2026-03-01"), open("2026-04-01"), open("2026-02-01")];
    const { overdue, dueThisWeek } = reminderLists(list, today);
    expect(overdue).toEqual([list[3], list[1]]);
    expect(dueThisWeek).toEqual([list[0]]);
  });
});
