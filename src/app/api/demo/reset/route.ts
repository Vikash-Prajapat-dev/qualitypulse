import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";

import { handleApi } from "@/lib/api";
import { isDemo } from "@/lib/demo";
import { AppError } from "@/lib/errors";
import { resetDemo } from "@/lib/services/demo";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

const digest = (text: string) => createHash("sha256").update(text).digest();

// Called each night by Vercel Cron, which sends CRON_SECRET as a bearer token.
// Outside the demo, or with no secret set, this address does not exist.
export const GET = handleApi(async (request: Request) => {
  const secret = process.env.CRON_SECRET;
  if (!isDemo() || !secret) throw new AppError("NOT_FOUND");
  const given = request.headers.get("authorization") ?? "";
  if (!timingSafeEqual(digest(given), digest(`Bearer ${secret}`))) {
    throw new AppError("UNAUTHORIZED");
  }
  await resetDemo();
  return NextResponse.json({ status: "reset" });
});
