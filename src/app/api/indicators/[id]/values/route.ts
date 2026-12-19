import { NextResponse } from "next/server";

import { handleApi, readJson } from "@/lib/api";
import { listValues, saveValue } from "@/lib/services/monthly";
import { authorize } from "@/lib/session";

type Context = { params: Promise<{ id: string }> };

export const GET = handleApi(async (_: Request, { params }: Context) => {
  await authorize("indicators.manage");
  return NextResponse.json({ values: await listValues((await params).id) });
});

export const POST = handleApi(async (request: Request, { params }: Context) => {
  const user = await authorize("indicators.manage");
  const body = await readJson(request);
  return NextResponse.json({ value: await saveValue(user.id, (await params).id, body) });
});
