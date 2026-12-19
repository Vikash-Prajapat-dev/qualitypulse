import { NextResponse } from "next/server";

import { handleApi, readJson } from "@/lib/api";
import { updateIndicator } from "@/lib/services/indicators";
import { authorize } from "@/lib/session";

export const PATCH = handleApi(
  async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
    const user = await authorize("indicators.manage");
    const { id } = await params;
    const indicator = await updateIndicator(user.id, id, await readJson(request));
    return NextResponse.json({ indicator });
  },
);
