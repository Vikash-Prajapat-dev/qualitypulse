import { NextResponse } from "next/server";

import { AppError, toAppError } from "@/lib/errors";

// Wraps a route handler so every failure returns { error: { code, message } }.
export function handleApi<A extends unknown[]>(handler: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await handler(...args);
    } catch (error) {
      const { code, message, status } = toAppError(error);
      return NextResponse.json({ error: { code, message } }, { status });
    }
  };
}

// Requiring a JSON content type blocks cross-site HTML form posts.
export async function readJson(request: Request): Promise<unknown> {
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    throw new AppError("BAD_REQUEST", "Send JSON");
  }
  try {
    return await request.json();
  } catch {
    throw new AppError("BAD_REQUEST", "Invalid JSON");
  }
}
