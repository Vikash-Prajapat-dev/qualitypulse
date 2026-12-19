import indicatorsFile from "../../prisma/seed/indicators.json";
import { indicatorSchema } from "./validation";

// Relative imports: the seed script runs this without the "@/" alias.
export function starterIndicators() {
  return indicatorSchema.array().parse(indicatorsFile.indicators);
}
