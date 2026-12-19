// Rate maths for indicators. Pure and unit tested.
import type { GoodDirection } from "@prisma/client";

import { todayInIndia } from "@/lib/dates";

export const MONTHS_FOR_LIMITS = 12;

// Null means "no data". A zero denominator is never shown as a rate of zero.
export function rate(numerator: number, denominator: number, scale: number): number | null {
  return denominator > 0 ? (numerator / denominator) * scale : null;
}

// A simple guide: mean plus and minus three standard deviations of the monthly rates.
export function controlLimits(rates: (number | null)[]) {
  const values = rates.filter((value): value is number => value !== null);
  if (values.length < MONTHS_FOR_LIMITS) return null;

  const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
  const variance = values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / (values.length - 1);
  const spread = 3 * Math.sqrt(variance);
  return { mean, upper: mean + spread, lower: Math.max(0, mean - spread) };
}

export function isOffTarget(
  value: number | null,
  target: number | null,
  goodDirection: GoodDirection,
): boolean | null {
  if (value === null || target === null) return null;
  return goodDirection === "LOW" ? value > target : value < target;
}

export function formatRate(value: number | null): string | null {
  return value === null ? null : String(Math.round(value * 100) / 100);
}

export function currentMonth(now = new Date()): string {
  return todayInIndia(now).slice(0, 7);
}

export function addMonths(month: string, delta: number): string {
  const [year, m] = month.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(year, m - 1 + delta, 1)).toISOString().slice(0, 7);
}

// `count` months ending with `month`, oldest first.
export function lastMonths(month: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => addMonths(month, i - count + 1));
}
