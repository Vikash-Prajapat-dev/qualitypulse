import { NextResponse } from "next/server";

import { handleApi, readJson } from "@/lib/api";
import { importIndicators } from "@/lib/services/indicators";
import { authorize } from "@/lib/session";

// Send an empty JSON object as the body.
export const POST = handleApi(async (request: Request) => {
  const user = await authorize("indicators.manage");
  await readJson(request);
  return NextResponse.json(await importIndicators(user.id));
});
