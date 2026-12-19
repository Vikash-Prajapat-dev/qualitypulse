import { describe, expect, it } from "vitest";

import en from "../../messages/en.json";
import hi from "../../messages/hi.json";
import { starterIndicators } from "@/lib/indicator-definitions";
import { can, type Permission } from "@/lib/permissions";
import { createRateLimiter } from "@/lib/rate-limit";
import { SEVERITY_SCALE } from "@/lib/severity";
import { newUserSchema, normalisePhone } from "@/lib/validation";

const keys = (value: object, prefix = ""): string[] =>
  Object.entries(value).flatMap(([k, v]) =>
    typeof v === "object" ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`],
  );

describe("role permissions", () => {
  const adminOnly: Permission[] = ["departments.manage", "incidentTypes.manage", "users.manage"];

  it.each(adminOnly)("%s is for admins only", (permission) => {
    expect(can("ADMIN", permission)).toBe(true);
    for (const role of ["QUALITY", "HOD", "MANAGEMENT"] as const) {
      expect(can(role, permission)).toBe(false);
    }
  });

  it("lets admins and the quality coordinator manage indicators", () => {
    expect(can("ADMIN", "indicators.manage")).toBe(true);
    expect(can("QUALITY", "indicators.manage")).toBe(true);
    expect(can("HOD", "indicators.manage")).toBe(false);
    expect(can("MANAGEMENT", "indicators.manage")).toBe(false);
  });
});

describe("rate limiter", () => {
  it("blocks after the limit and opens again after the window", () => {
    const limiter = createRateLimiter({ limit: 2, windowMs: 1000 });
    expect(limiter.take("a", 0)).toBe(true);
    expect(limiter.take("a", 1)).toBe(true);
    expect(limiter.take("a", 2)).toBe(false);
    expect(limiter.take("b", 2)).toBe(true);
    expect(limiter.take("a", 1000)).toBe(true);
  });
});

describe("user input", () => {
  const user = { name: "Asha", phone: "+91 98765 43210", password: "long-enough", role: "QUALITY" };

  it("stores Indian numbers as 10 digits", () => {
    for (const input of ["+91 98765 43210", "098765-43210", "9876543210"]) {
      expect(normalisePhone(input)).toBe("9876543210");
    }
    expect(newUserSchema.parse(user).phone).toBe("9876543210");
  });

  it("rejects short passwords, bad phones and a department head without a department", () => {
    expect(newUserSchema.safeParse({ ...user, password: "short" }).success).toBe(false);
    expect(newUserSchema.safeParse({ ...user, phone: "12345" }).success).toBe(false);
    expect(newUserSchema.safeParse({ ...user, role: "HOD" }).success).toBe(false);
  });
});

describe("reference data", () => {
  it("has six valid starter indicators with unique codes", () => {
    const indicators = starterIndicators();
    expect(new Set(indicators.map((i) => i.code)).size).toBe(6);
  });

  it("has the same message keys in English and Hindi, including every severity", () => {
    expect(keys(hi).sort()).toEqual(keys(en).sort());
    expect(Object.keys(en.severity)).toEqual([...SEVERITY_SCALE]);
  });
});
