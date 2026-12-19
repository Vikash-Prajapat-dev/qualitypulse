import { NextResponse } from "next/server";

import { handleApi } from "@/lib/api";
import { listIncidents } from "@/lib/services/incidents";
import { authorize } from "@/lib/session";

export const GET = handleApi(async (request: Request) => {
  const user = await authorize("incidents.read");
  const filters = Object.fromEntries(new URL(request.url).searchParams);
  return NextResponse.json(await listIncidents(user, filters));
});
