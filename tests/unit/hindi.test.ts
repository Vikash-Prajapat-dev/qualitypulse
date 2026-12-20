import { describe, expect, it } from "vitest";

import { localName } from "@/lib/builtin-names";
import { departments, incidentTypes, starterIndicators } from "../../prisma/seed/reference";

const builtIn = [
  ...departments,
  ...incidentTypes,
  ...starterIndicators.flatMap((i) => [i.name, i.numeratorLabel, i.denominatorLabel]),
];

describe("Hindi names", () => {
  it.each(builtIn)("has one for %s", (name) => {
    expect(localName(name, "hi")).toMatch(/[ऀ-ॿ]/);
  });

  it("leaves English and the hospital's own names alone", () => {
    expect(localName("ICU", "en")).toBe("ICU");
    expect(localName("Radiology", "hi")).toBe("Radiology");
  });
});
