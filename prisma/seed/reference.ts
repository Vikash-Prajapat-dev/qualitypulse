import { z } from "zod";

import indicatorsFile from "./indicators.json";

const indicatorSchema = z.object({
  code: z.string().min(1),
  name: z.string().min(1),
  numeratorLabel: z.string().min(1),
  denominatorLabel: z.string().min(1),
  scale: z.union([z.literal(100), z.literal(1000)]),
  goodDirection: z.enum(["LOW", "HIGH"]),
  target: z.number().nonnegative().optional(),
});

export const starterIndicators = z.array(indicatorSchema).parse(indicatorsFile.indicators);

export const incidentTypes = [
  "Medication",
  "Fall",
  "Equipment",
  "Procedure",
  "Infection",
  "Documentation",
  "Communication",
  "Other",
] as const;

export const departments = [
  "Emergency",
  "ICU",
  "General Ward",
  "Operation Theatre",
  "Pharmacy",
  "Laboratory",
] as const;
