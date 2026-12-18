// Pure generator for invented demo data. No database access, so it is unit tested.
import type { ActionStatus, IncidentStatus, Severity } from "@prisma/client";

import { departments, incidentTypes, starterIndicators } from "./reference";

export const DEMO_INCIDENT_COUNT = 60;
export const DEMO_ACTION_COUNT = 30;
export const DEMO_OVERDUE_COUNT = 8;
export const DEMO_MONTHS = 12;

const DAY_MS = 24 * 60 * 60 * 1000;

type TypeName = (typeof incidentTypes)[number];

const scenarios: Record<TypeName, { description: string; action: string }> = {
  Medication: {
    description: "Dose was charted at the wrong time; noticed at the next medication round.",
    action: "Add a second check for timed doses on the medication chart.",
  },
  Fall: {
    description: "Patient slipped near the bed while getting up without assistance.",
    action: "Add a fall-risk tag at admission and keep the call bell within reach.",
  },
  Equipment: {
    description: "Infusion pump stopped with an error during use and was replaced.",
    action: "Set up a weekly pump check and label faulty units for repair.",
  },
  Procedure: {
    description: "A step in the pre-procedure checklist was skipped and caught before starting.",
    action: "Make the checklist sign-off compulsory before the procedure begins.",
  },
  Infection: {
    description: "Hand hygiene supplies were empty at the point of care.",
    action: "Assign daily refill of hand rub dispensers to one person per shift.",
  },
  Documentation: {
    description: "Consent form was found incomplete during file review.",
    action: "Add a consent completeness check to the admission file.",
  },
  Communication: {
    description: "A verbal order was not passed on at shift handover.",
    action: "Use a written handover sheet that lists pending orders.",
  },
  Other: {
    description: "Water on the corridor floor was not marked with a warning sign.",
    action: "Keep wet-floor signs at each nursing station.",
  },
};

// Mostly low-harm, as in a healthy reporting culture; two sentinel events.
const severityPattern: Severity[] = [
  "NEAR_MISS",
  "NO_HARM",
  "MINOR",
  "NEAR_MISS",
  "NO_HARM",
  "MODERATE",
  "NEAR_MISS",
  "MINOR",
  "NO_HARM",
  "MAJOR",
];
const SENTINEL_INDEXES = new Set([17, 52]);

export interface DemoAction {
  text: string;
  dueDate: Date;
  status: ActionStatus;
  doneOn: Date | null;
  verificationNote: string | null;
}

export interface DemoIncident {
  typeName: TypeName;
  departmentName: (typeof departments)[number];
  severity: Severity;
  status: IncidentStatus;
  description: string;
  occurredAt: Date;
  reportedAt: Date;
  closedAt: Date | null;
  anonymous: boolean;
  investigation: { factors: string[]; fiveWhys: string; rootCause: string } | null;
  actions: DemoAction[];
}

function dateOnly(ms: number): Date {
  return new Date(new Date(ms).toISOString().slice(0, 10));
}

const factorSets = [
  ["process"],
  ["people", "communication"],
  ["equipment"],
  ["environment", "process"],
  ["communication"],
];

// Index 0 is the oldest incident. The newest ones are still being worked on.
function statusFor(index: number): IncidentStatus {
  if (index < 38) return "CLOSED";
  if (index < 42) return "VERIFYING";
  if (index < 50) return "ACTION_PENDING";
  if (index < 54) return "INVESTIGATING";
  if (index < 57) return "TRIAGED";
  return "NEW";
}

// How many actions each incident gets; adds up to DEMO_ACTION_COUNT.
function actionCountFor(index: number): number {
  if (index >= 42 && index < 50) return 1; // 8 open and overdue
  if (index >= 38 && index < 42) return 2; // 8 done, waiting to be checked
  if (index >= 50 && index < 54) return 1; // 4 open, not yet due
  return index >= 18 && index < 28 ? 1 : 0; // 10 verified on closed incidents
}

export function buildDemoIncidents(now: Date): DemoIncident[] {
  const spanDays = 360;
  return Array.from({ length: DEMO_INCIDENT_COUNT }, (_, index) => {
    const ageDays = Math.round(spanDays - (index * (spanDays - 1)) / (DEMO_INCIDENT_COUNT - 1));
    const reportedAt = new Date(now.getTime() - ageDays * DAY_MS);
    const occurredAt = new Date(reportedAt.getTime() - (1 + (index % 6)) * 60 * 60 * 1000);
    const typeName = incidentTypes[(index * 3) % incidentTypes.length]!;
    const status = statusFor(index);
    const scenario = scenarios[typeName];
    const investigated = !["NEW", "TRIAGED"].includes(status);

    const actions: DemoAction[] = Array.from({ length: actionCountFor(index) }, (_, n) => {
      if (status === "CLOSED") {
        const doneOn = dateOnly(reportedAt.getTime() + 10 * DAY_MS);
        return {
          text: scenario.action,
          dueDate: dateOnly(reportedAt.getTime() + 14 * DAY_MS),
          status: "VERIFIED",
          doneOn,
          verificationNote: "Checked on the ward two weeks later; practice is being followed.",
        };
      }
      const text = n === 0 ? scenario.action : "Brief all shifts on the change and record attendance.";
      if (status === "VERIFYING") {
        return {
          text,
          dueDate: dateOnly(now.getTime() + 3 * DAY_MS),
          status: "DONE",
          doneOn: dateOnly(now.getTime() - 2 * DAY_MS),
          verificationNote: null,
        };
      }
      const overdue = status === "ACTION_PENDING";
      const offsetDays = overdue ? -(2 + (index % 10)) : 4 + (index % 10);
      return {
        text,
        dueDate: dateOnly(now.getTime() + offsetDays * DAY_MS),
        status: "OPEN",
        doneOn: null,
        verificationNote: null,
      };
    });

    return {
      typeName,
      departmentName: departments[(index * 5 + Math.floor(index / 6)) % departments.length]!,
      severity: SENTINEL_INDEXES.has(index)
        ? "SENTINEL"
        : severityPattern[index % severityPattern.length]!,
      status,
      description: scenario.description,
      occurredAt,
      reportedAt,
      closedAt: status === "CLOSED" ? new Date(reportedAt.getTime() + 25 * DAY_MS) : null,
      anonymous: index % 4 === 0,
      investigation: investigated
        ? {
            factors: factorSets[index % factorSets.length]!,
            fiveWhys: "Why did it happen? The step depended on memory.\nWhy? There was no written prompt.",
            rootCause: status === "INVESTIGATING" ? "" : "No standard check for this step.",
          }
        : null,
      actions,
    };
  });
}

// The last `count` complete months before `now`, oldest first, as YYYY-MM.
export function previousMonths(now: Date, count: number): string[] {
  return Array.from({ length: count }, (_, i) =>
    new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (count - i), 1))
      .toISOString()
      .slice(0, 7),
  );
}

// [denominator, numerator at the start of the year, numerator at the end]
const indicatorShapes: Record<string, [number, number, number]> = {
  FALLS: [2400, 5, 2],
  MED_ERRORS: [9000, 30, 16],
  HAI: [2400, 17, 11],
  DISCHARGE_TAT: [520, 340, 430],
  READMIT_30: [520, 34, 24],
  EQUIP_DOWN: [4300, 180, 120],
};

export function buildDemoIndicatorValues(now: Date) {
  const months = previousMonths(now, DEMO_MONTHS);
  return starterIndicators.flatMap(({ code }) => {
    const shape = indicatorShapes[code];
    if (!shape) return []; // indicators added to the JSON later get no demo values
    const [base, start, end] = shape;
    return months.map((month, i) => {
      const wobble = [0, 1, -1, 2, -2, 0][i % 6]!;
      const trend = start + ((end - start) * i) / (DEMO_MONTHS - 1);
      return {
        code,
        month,
        numerator: Math.max(0, Math.round(trend) + wobble),
        denominator: base + wobble * Math.round(base / 100),
      };
    });
  });
}
