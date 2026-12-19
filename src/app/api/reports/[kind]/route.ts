import { NextResponse } from "next/server";

import { handleApi } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { currentMonth } from "@/lib/indicators";
import { getActionStats, getIncidentTrends, getScorecard } from "@/lib/services/reports";
import { authorize } from "@/lib/session";

const reports = new Map<string, (month: string) => Promise<unknown>>([
  ["incidents", getIncidentTrends],
  ["actions", getActionStats],
  ["scorecard", getScorecard],
]);

// ?month=YYYY-MM, the current month if left out.
export const GET = handleApi(
  async (request: Request, { params }: { params: Promise<{ kind: string }> }) => {
    await authorize("reports.read");
    const report = reports.get((await params).kind);
    if (!report) throw new AppError("NOT_FOUND");
    const month = new URL(request.url).searchParams.get("month") ?? currentMonth();
    return NextResponse.json(await report(month));
  },
);
