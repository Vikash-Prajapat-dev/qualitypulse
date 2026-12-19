import { NextResponse } from "next/server";

import { handleApi, readJson } from "@/lib/api";
import { createIndicator, listIndicators } from "@/lib/services/indicators";
import { authorize } from "@/lib/session";

export const GET = handleApi(async () => {
  await authorize("indicators.manage");
  return NextResponse.json({ indicators: await listIndicators() });
});

export const POST = handleApi(async (request: Request) => {
  const user = await authorize("indicators.manage");
  const indicator = await createIndicator(user.id, await readJson(request));
  return NextResponse.json({ indicator }, { status: 201 });
});
