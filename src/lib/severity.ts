import type { Severity } from "@prisma/client";

// Fixed scale, least to most serious. Names and descriptions are in messages/*.json.
export const SEVERITY_SCALE = [
  "NEAR_MISS",
  "NO_HARM",
  "MINOR",
  "MODERATE",
  "MAJOR",
  "SENTINEL",
] as const satisfies readonly Severity[];
