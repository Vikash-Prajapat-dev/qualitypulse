import { revalidatePath } from "next/cache";

import { toAppError, type ErrorCode } from "@/lib/errors";

export type ActionState = { ok?: true; added?: number; error?: ErrorCode };

export async function runAction(
  path: string,
  work: () => Promise<Omit<ActionState, "ok">>,
): Promise<ActionState> {
  try {
    const result = await work();
    revalidatePath(path);
    return { ok: true, ...result };
  } catch (error) {
    return { error: toAppError(error).code };
  }
}
