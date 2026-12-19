"use server";

import { runAction, type ActionState } from "@/lib/run-action";
import { updateIncident } from "@/lib/services/incidents";
import { authorize } from "@/lib/session";

// Only the fields present in the form are changed.
export async function updateIncidentAction(_: ActionState, form: FormData) {
  const id = String(form.get("id") ?? "");
  return runAction(`/incidents/${id}`, async () => {
    const user = await authorize("incidents.update");
    const patch: Record<string, string | null> = {};
    for (const key of ["status", "severity", "typeId", "departmentId", "ownerId"]) {
      const value = form.get(key);
      if (typeof value !== "string") continue;
      patch[key] = key === "ownerId" && !value ? null : value;
    }
    await updateIncident(user, id, patch);
    return {};
  });
}
