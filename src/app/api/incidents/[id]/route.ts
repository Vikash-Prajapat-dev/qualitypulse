import { NextResponse } from "next/server";

import { handleApi, readJson } from "@/lib/api";
import { getIncident, updateIncident } from "@/lib/services/incidents";
import { authorize } from "@/lib/session";

type Context = { params: Promise<{ id: string }> };

export const GET = handleApi(async (_: Request, { params }: Context) => {
  const user = await authorize("incidents.read");
  return NextResponse.json(await getIncident(user, (await params).id));
});

export const PATCH = handleApi(async (request: Request, { params }: Context) => {
  const user = await authorize("incidents.update");
  const body = await readJson(request);
  return NextResponse.json(await updateIncident(user, (await params).id, body));
});
