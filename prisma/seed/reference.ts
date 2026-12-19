import { starterIndicators as loadStarterIndicators } from "../../src/lib/indicator-definitions";

export const starterIndicators = loadStarterIndicators();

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
