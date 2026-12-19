// Grouping and CSV for reports. Pure and unit tested.
import type { Severity } from "@prisma/client";

import { todayInIndia } from "@/lib/dates";
import { addMonths } from "@/lib/indicators";
import { SEVERITY_SCALE } from "@/lib/severity";

// The instants a month starts and ends in India.
export function monthBounds(month: string) {
  const at = (m: string) => new Date(`${m}-01T00:00:00+05:30`);
  return { start: at(month), end: at(addMonths(month, 1)) };
}

type Counted = {
  occurredAt: Date;
  severity: Severity;
  type: { name: string };
  department: { name: string };
};

export function summarise(incidents: Counted[], months: string[]) {
  const monthOf = (incident: Counted) => todayInIndia(incident.occurredAt).slice(0, 7);
  const zeros = () => months.map(() => 0);

  const group = (key: (incident: Counted) => string) => {
    const rows = new Map<string, number[]>();
    for (const incident of incidents) {
      const column = months.indexOf(monthOf(incident));
      if (column < 0) continue;
      const counts = rows.get(key(incident)) ?? zeros();
      counts[column]! += 1;
      rows.set(key(incident), counts);
    }
    return [...rows].map(([name, counts]) => ({ name, counts }));
  };
  const byName = (rows: ReturnType<typeof group>) =>
    rows.sort((a, b) => a.name.localeCompare(b.name));

  const severity = group((i) => i.severity);
  return {
    total: months.map((m) => incidents.filter((i) => monthOf(i) === m).length),
    type: byName(group((i) => i.type.name)),
    department: byName(group((i) => i.department.name)),
    // In scale order, least to most serious.
    severity: SEVERITY_SCALE.flatMap((level) => severity.filter((row) => row.name === level)),
  };
}

export function toCsv(rows: (string | number | null | undefined)[][]): string {
  const cell = (value: string | number | null | undefined) => {
    if (value === null || value === undefined) return "";
    let text = String(value);
    if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
    return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  // The leading mark makes Excel read Hindi text correctly.
  return "\uFEFF" + rows.map((row) => row.map(cell).join(",") + "\r\n").join("");
}
