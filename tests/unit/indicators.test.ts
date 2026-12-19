import { describe, expect, it } from "vitest";

import { controlLimits, currentMonth, isOffTarget, lastMonths, rate } from "@/lib/indicators";
import { monthBounds, summarise, toCsv } from "@/lib/reports";

describe("rate", () => {
  it("is numerator over denominator times the scale", () => {
    expect(rate(3, 2000, 1000)).toBe(1.5);
    expect(rate(45, 60, 100)).toBe(75);
    expect(rate(0, 50, 100)).toBe(0);
  });

  it("is no data, never zero, when the denominator is zero", () => {
    expect(rate(0, 0, 100)).toBeNull();
    expect(rate(4, 0, 1000)).toBeNull();
  });
});

describe("control limits", () => {
  const eleven = Array.from({ length: 11 }, () => 2);

  it("appear only with 12 or more months of data", () => {
    expect(controlLimits(eleven)).toBeNull();
    expect(controlLimits([...eleven, null])).toBeNull();
    expect(controlLimits([...eleven, 2])).not.toBeNull();
  });

  it("are the mean plus and minus three standard deviations", () => {
    const series = [10, 12, 10, 12, 10, 12, 10, 12, 10, 12, 10, 12];
    const sd = Math.sqrt(12 / 11);
    const limits = controlLimits(series)!;
    expect(limits.mean).toBe(11);
    expect(limits.upper).toBeCloseTo(11 + 3 * sd);
    expect(limits.lower).toBeCloseTo(11 - 3 * sd);
  });

  it("never put the lower limit below zero", () => {
    expect(controlLimits([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 12])!.lower).toBe(0);
  });
});

describe("target", () => {
  it("depends on which direction is good", () => {
    expect(isOffTarget(3, 2, "LOW")).toBe(true);
    expect(isOffTarget(2, 2, "LOW")).toBe(false);
    expect(isOffTarget(80, 90, "HIGH")).toBe(true);
    expect(isOffTarget(95, 90, "HIGH")).toBe(false);
  });

  it("is unknown without a rate or a target", () => {
    expect(isOffTarget(null, 2, "LOW")).toBeNull();
    expect(isOffTarget(1, null, "LOW")).toBeNull();
  });
});

describe("months", () => {
  it("follow the calendar in India", () => {
    expect(currentMonth(new Date("2026-01-31T18:30:00Z"))).toBe("2026-02");
    expect(lastMonths("2026-02", 3)).toEqual(["2025-12", "2026-01", "2026-02"]);
  });

  it("start and end at midnight in India", () => {
    const { start, end } = monthBounds("2026-12");
    expect(start.toISOString()).toBe("2026-11-30T18:30:00.000Z");
    expect(end.toISOString()).toBe("2026-12-31T18:30:00.000Z");
  });
});

describe("incident summary", () => {
  const incident = (occurred: string, type: string, severity: "MINOR" | "MAJOR") => ({
    occurredAt: new Date(occurred),
    severity,
    type: { name: type },
    department: { name: "ICU" },
  });

  it("counts by type, department and severity for each month", () => {
    const rows = summarise(
      [
        incident("2026-01-10T00:00:00Z", "Fall", "MINOR"),
        incident("2026-01-31T19:00:00Z", "Fall", "MAJOR"), // 1 February in India
        incident("2026-02-02T00:00:00Z", "Other", "MINOR"),
      ],
      ["2026-01", "2026-02"],
    );
    expect(rows.total).toEqual([1, 2]);
    expect(rows.type).toEqual([
      { name: "Fall", counts: [1, 1] },
      { name: "Other", counts: [0, 1] },
    ]);
    expect(rows.severity).toEqual([
      { name: "MINOR", counts: [1, 1] },
      { name: "MAJOR", counts: [0, 1] },
    ]);
  });
});

describe("CSV", () => {
  it("quotes separators, quotes and line breaks", () => {
    expect(toCsv([["a,b", 'say "hi"', "two\nlines", null, 3]])).toBe(
      '\uFEFF"a,b","say ""hi""","two\nlines",,3\r\n',
    );
  });

  // Report text comes from the public form, so it must not run as a spreadsheet formula.
  it.each(["=1+1", "+1", "-1", "@cmd", "\tx"])("disarms %j", (value) => {
    expect(toCsv([[value]])).toContain(`'${value}`);
  });
});
