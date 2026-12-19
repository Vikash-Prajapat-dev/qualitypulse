import { NextResponse } from "next/server";

import { handleApi, readJson } from "@/lib/api";
import { saveInvestigation } from "@/lib/services/capa";
import { authorize } from "@/lib/session";

export const PUT = handleApi(
  async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
    const user = await authorize("investigations.manage");
    const body = await readJson(request);
    return NextResponse.json(await saveInvestigation(user, (await params).id, body));
  },
);
