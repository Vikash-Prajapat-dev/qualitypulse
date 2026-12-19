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
// The body is read in pieces so an oversized one is dropped early.
export async function readJson(request: Request, maxBytes = 100_000): Promise<unknown> {
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    throw new AppError("BAD_REQUEST", "Send JSON");
  }

  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = request.body?.getReader();
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      throw new AppError("TOO_LARGE", "Request is too large");
    }
    chunks.push(value);
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new AppError("BAD_REQUEST", "Invalid JSON");
  }
}
