// Codes are translated under "errors" in messages/*.json.
export type ErrorCode =
  | "BAD_REQUEST"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "DUPLICATE"
  | "LAST_ADMIN"
  | "SELF_LOCKOUT"
  | "TOO_LARGE"
  | "BAD_PHOTO"
  | "RATE_LIMITED"
  | "INVALID_MOVE"
  | "NEEDS_OWNER"
  | "NEEDS_ACTION"
  | "OPEN_ACTIONS"
  | "UNVERIFIED_ACTIONS"
  | "OWNER_INVALID"
  | "NOT_AT_THIS_STAGE"
  | "PAST_DUE_DATE"
  | "INCOMPLETE_ROW"
  | "DEMO_LOCKED"
  | "INCIDENT_CLOSED"
  | "CONFLICT"
  | "INTERNAL";

const statuses: Record<ErrorCode, number> = {
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  DUPLICATE: 409,
  LAST_ADMIN: 409,
  SELF_LOCKOUT: 409,
  TOO_LARGE: 400,
  BAD_PHOTO: 400,
  RATE_LIMITED: 429,
  INVALID_MOVE: 409,
  NEEDS_OWNER: 409,
  NEEDS_ACTION: 409,
  OPEN_ACTIONS: 409,
  UNVERIFIED_ACTIONS: 409,
  OWNER_INVALID: 400,
  NOT_AT_THIS_STAGE: 409,
  PAST_DUE_DATE: 400,
  INCOMPLETE_ROW: 400,
  DEMO_LOCKED: 403,
  INCIDENT_CLOSED: 409,
  CONFLICT: 409,
  INTERNAL: 500,
};

export class AppError extends Error {
  readonly status: number;

  constructor(
    readonly code: ErrorCode,
    message: string = code,
  ) {
    super(message);
    this.status = statuses[code];
  }
}

// Turns anything thrown by a service into an AppError without leaking details.
export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;

  if (error instanceof Error && error.name === "ZodError") {
    const issues = (error as Error & { issues: { path: PropertyKey[]; message: string }[] }).issues;
    const detail = issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    return new AppError("BAD_REQUEST", detail);
  }

  const prismaCode = (error as { code?: unknown } | null)?.code;
  if (prismaCode === "P2002") return new AppError("DUPLICATE");
  if (prismaCode === "P2034") return new AppError("CONFLICT"); // two edits at once
  if (prismaCode === "P2025") return new AppError("NOT_FOUND");
  if (prismaCode === "P2003") return new AppError("BAD_REQUEST", "Unknown related record");

  console.error(error);
  return new AppError("INTERNAL", "Something went wrong");
}
