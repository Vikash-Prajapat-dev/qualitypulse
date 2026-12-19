import { z } from "zod";

import { currentMonth } from "@/lib/indicators";
import { STATUSES } from "@/lib/incident-status";
import { SEVERITY_SCALE } from "@/lib/severity";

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

const id = z.string().min(1).max(40);
const blankToNull = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((value) => value || null);

export const reportSchema = z.object({
  description: z.string().trim().min(5).max(4000),
  departmentId: id,
  typeId: id,
  severity: z.enum(SEVERITY_SCALE),
  // A few minutes' grace for phone clocks that run fast.
  occurredAt: z.iso
    .datetime()
    .transform((value) => new Date(value))
    .refine((date) => date.getTime() <= Date.now() + 5 * 60_000, "is in the future")
    .refine((date) => date.getUTCFullYear() >= 2000, "is too old"),
  // A hospital ID has a digit and no spaces, which keeps names out.
  patientRef: blankToNull(30).pipe(
    z
      .string()
      .regex(/^(?=.*\d)[A-Za-z0-9/._-]+$/, "hospital ID only")
      .nullable(),
  ),
  contact: blankToNull(100),
  anonymous: z.boolean(),
  photo: z.base64().nullish(),
});

export const incidentUpdateSchema = z
  .strictObject({
    status: z.enum(STATUSES).optional(),
    ownerId: id.nullable().optional(),
    severity: z.enum(SEVERITY_SCALE).optional(),
    typeId: id.optional(),
    departmentId: id.optional(),
  })
  .refine((patch) => Object.keys(patch).length > 0, "nothing to change");

export const incidentFilterSchema = z.object({
  status: z.enum([...STATUSES, "OPEN"]).optional(),
  severity: z.enum(SEVERITY_SCALE).optional(),
  departmentId: id.optional(),
  overdue: z.literal("1").optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});

export const FACTORS = ["people", "process", "equipment", "environment", "communication"] as const;

export const investigationSchema = z.strictObject({
  factors: z.array(z.enum(FACTORS)).transform((list) => [...new Set(list)]),
  fiveWhys: z.string().trim().max(4000),
  rootCause: z.string().trim().max(2000),
});

const actionText = z.string().trim().min(5).max(1000);

export const newActionSchema = z.strictObject({
  text: actionText,
  ownerId: id,
  dueDate: z.iso.date(),
});

// Either a status move or an edit of an open action, never both.
export const actionUpdateSchema = z
  .strictObject({
    actionId: id,
    status: z.enum(["OPEN", "DONE", "VERIFIED"]).optional(),
    verificationNote: z.string().trim().min(5).max(1000).optional(),
    text: actionText.optional(),
    ownerId: id.optional(),
    dueDate: z.iso.date().optional(),
  })
  .refine(
    (patch) => {
      const edits = [patch.text, patch.ownerId, patch.dueDate].some((v) => v !== undefined);
      return patch.status ? !edits : edits;
    },
    { message: "change the status or the details, one at a time" },
  )
  .refine((patch) => (patch.status === "VERIFIED") === (patch.verificationNote !== undefined), {
    path: ["verificationNote"],
    message: "a note is needed to verify, and only then",
  });

export const monthSchema = z
  .string()
  .regex(/^20\d\d-(0[1-9]|1[0-2])$/, "use YYYY-MM")
  .refine((month) => month <= currentMonth(), "is in the future");

const count = z.number().int().min(0).max(1_000_000_000);

export const indicatorValueSchema = z.strictObject({
  month: monthSchema,
  numerator: count,
  denominator: count,
  note: z
    .string()
    .trim()
    .max(500)
    .nullish()
    .transform((value) => value || null),
});

export const monthEntrySchema = z.strictObject({
  month: monthSchema,
  values: z.array(indicatorValueSchema.omit({ month: true }).extend({ indicatorId: id })),
  patientDays: z.array(z.strictObject({ departmentId: id, patientDays: count })),
});
