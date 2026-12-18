import { describe, expect, it } from "vitest";

import {
  buildDemoIncidents,
  buildDemoIndicatorValues,
  DEMO_ACTION_COUNT,
  DEMO_INCIDENT_COUNT,
  DEMO_OVERDUE_COUNT,
  previousMonths,
} from "../../prisma/seed/demo-data";
import { departments, starterIndicators } from "../../prisma/seed/reference";

const now = new Date("2026-03-15T10:00:00Z");
const incidents = buildDemoIncidents(now);
const actions = incidents.flatMap((i) => i.actions);

describe("demo seed data", () => {
  it("has 60 incidents and 30 actions, some overdue", () => {
    const today = new Date("2026-03-15");
    expect(incidents).toHaveLength(DEMO_INCIDENT_COUNT);
    expect(actions).toHaveLength(DEMO_ACTION_COUNT);
    expect(actions.filter((a) => a.status === "OPEN" && a.dueDate < today)).toHaveLength(
      DEMO_OVERDUE_COUNT,
    );
  });

  it("covers every department across the last 12 months, never in the future", () => {
    expect(new Set(incidents.map((i) => i.departmentName)).size).toBe(departments.length);
    expect(new Set(incidents.map((i) => i.reportedAt.toISOString().slice(0, 7))).size).toBeGreaterThanOrEqual(12);
    for (const incident of incidents) {
      expect(incident.occurredAt < incident.reportedAt).toBe(true);
      expect(incident.reportedAt < now).toBe(true);
      if (incident.closedAt) expect(incident.closedAt < now).toBe(true);
    }
  });

  it("never closes an incident with an unverified action", () => {
    for (const incident of incidents.filter((i) => i.status === "CLOSED")) {
      expect(incident.closedAt).not.toBeNull();
      expect(incident.actions.every((a) => a.status === "VERIFIED" && a.verificationNote)).toBe(true);
    }
  });

  it("builds 12 complete months of valid values for each starter indicator", () => {
    const values = buildDemoIndicatorValues(now);
    expect(values).toHaveLength(starterIndicators.length * 12);
    expect(values.every((v) => v.denominator > 0 && v.numerator >= 0 && v.numerator <= v.denominator)).toBe(true);
  });

  it("lists previous months across a year boundary", () => {
    expect(previousMonths(now, 4)).toEqual(["2025-11", "2025-12", "2026-01", "2026-02"]);
  });
});
