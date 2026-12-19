import { NextResponse } from "next/server";

import { handleApi, readJson } from "@/lib/api";
import { addAction, updateAction } from "@/lib/services/capa";
import { authorize } from "@/lib/session";

type Context = { params: Promise<{ id: string }> };

export const POST = handleApi(async (request: Request, { params }: Context) => {
  const user = await authorize("actions.create");
  const body = await readJson(request);
  return NextResponse.json(await addAction(user, (await params).id, body), { status: 201 });
});

export const PATCH = handleApi(async (request: Request, { params }: Context) => {
  const user = await authorize("actions.update");
  const body = await readJson(request);
  return NextResponse.json(await updateAction(user, (await params).id, body));
});
