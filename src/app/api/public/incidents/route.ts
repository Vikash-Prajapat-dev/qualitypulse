import { NextResponse } from "next/server";

import { handleApi, readJson } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { createRateLimiter } from "@/lib/rate-limit";
import { reportIncident } from "@/lib/services/incidents";
import { getCurrentUser } from "@/lib/session";
import { reportSchema } from "@/lib/validation";

// Public: anyone on the network can report, signed in or not.
const limiter = createRateLimiter({
  limit: Number(process.env.REPORT_LIMIT_PER_HOUR) || 5,
  windowMs: 60 * 60_000,
});

// Held in memory for the limit only; never written to the database or a log.
// A reverse proxy appends the real address last.
function clientAddress(request: Request) {
  return request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "unknown";
}

export const POST = handleApi(async (request: Request) => {
  const body = await readJson(request, 1_500_000);
  // Checked before counting, so a mistyped report does not use up the limit.
  const { anonymous } = reportSchema.parse(body);
  if (!limiter.take(clientAddress(request))) {
    throw new AppError("RATE_LIMITED", "Too many reports from this device. Try again later.");
  }

  // The session is not even read for an anonymous report.
  const user = anonymous ? null : await getCurrentUser();
  return NextResponse.json(await reportIncident(body, user?.id ?? null), { status: 201 });
});
