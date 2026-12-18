import { NextResponse } from "next/server";

import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

// Public on purpose (Docker health check): reveals only up/down, no data.
export async function GET() {
  try {
    await db.$queryRaw`SELECT 1`;
    return NextResponse.json({ status: "ok", database: "up" });
  } catch (error) {
    console.error("Health check: database unreachable", error);
    return NextResponse.json(
      { error: { code: "DATABASE_DOWN", message: "Database unreachable" } },
      { status: 503 },
    );
  }
}
