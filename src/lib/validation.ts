import { z } from "zod";

// Indian mobile numbers, stored as 10 digits.
export function normalisePhone(input: string): string {
  const digits = input.replace(/[\s()-]/g, "").replace(/^(\+91|0)(?=\d{10}$)/, "");
  return digits;
}

export const phoneSchema = z
  .string()
  .transform(normalisePhone)
  .pipe(z.string().regex(/^\d{10}$/));

// bcrypt only reads the first 72 bytes.
export const passwordSchema = z
  .string()
  .min(8)
  .refine((value) => new TextEncoder().encode(value).length <= 72);

const name = z.string().trim().min(1).max(120);
const optionalText = z
  .string()
  .trim()
  .max(500)
  .nullish()
  .transform((value) => value || null);

export const departmentSchema = z.object({ name, patientDaysNote: optionalText });

export const incidentTypeSchema = z.object({ name, active: z.boolean().default(true) });

export const roleSchema = z.enum(["ADMIN", "QUALITY", "HOD", "MANAGEMENT"]);

const userFields = z.object({
  name,
  role: roleSchema,
  departmentId: z
    .string()
    .nullish()
    .transform((value) => value || null),
  active: z.boolean().default(true),
});

const hodHasDepartment = (user: { role: string; departmentId: string | null }) =>
  user.role !== "HOD" || user.departmentId !== null;
const hodIssue = { path: ["departmentId"], message: "A department head needs a department." };

export const newUserSchema = userFields
  .extend({ phone: phoneSchema, password: passwordSchema })
  .refine(hodHasDepartment, hodIssue);

export const userUpdateSchema = userFields
  .extend({
    // Empty means "keep the current password".
    password: z.preprocess((value) => value || undefined, passwordSchema.optional()),
  })
  .refine(hodHasDepartment, hodIssue);

export const indicatorSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_]{2,30}$/),
  name,
  numeratorLabel: name,
  denominatorLabel: name,
  scale: z.union([z.literal(100), z.literal(1000)]),
  goodDirection: z.enum(["LOW", "HIGH"]),
  target: z.number().nonnegative().nullish().default(null),
  departmentId: z
    .string()
    .nullish()
    .transform((value) => value || null),
  active: z.boolean().default(true),
});

// The code identifies an indicator across imports, so it cannot change.
export const indicatorUpdateSchema = indicatorSchema.omit({ code: true });
