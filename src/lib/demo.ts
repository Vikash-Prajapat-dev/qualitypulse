// The public demo (DEMO_MODE=true): invented data, public logins, reset every night.
// Relative import: the seed script runs this without the "@/" alias.
import { AppError } from "./errors";

export const isDemo = () => process.env.DEMO_MODE === "true";

// Public on purpose: it is printed on the demo's sign-in page.
export const DEMO_PASSWORD = "demo-password";

export const DEMO_LOGINS = [
  { phone: "9000000002", role: "QUALITY" },
  { phone: "9000000010", role: "HOD" },
  { phone: "9000000003", role: "MANAGEMENT" },
  { phone: "9000000001", role: "ADMIN" },
] as const;

// For things one visitor could use to spoil the demo for the next.
export function refuseInDemo() {
  if (isDemo()) throw new AppError("DEMO_LOCKED", "Not available in the demo");
}
