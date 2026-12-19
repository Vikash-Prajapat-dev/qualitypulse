// Hospitals using this are in India; the server usually runs in UTC.
export const HOSPITAL_TIME_ZONE = "Asia/Kolkata";

// Today's date in India as YYYY-MM-DD.
export function todayInIndia(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: HOSPITAL_TIME_ZONE }).format(now);
}

// For @db.Date columns, which Prisma returns as midnight UTC.
export function dateOnly(value: Date): string {
  return value.toISOString().slice(0, 10);
}

export function formatDateTime(value: Date, locale: string): string {
  return new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", {
    timeZone: HOSPITAL_TIME_ZONE,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(value);
}
