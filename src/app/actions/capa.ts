"use server";

import { runAction, type ActionState } from "@/lib/run-action";
import { addAction, saveInvestigation, updateAction } from "@/lib/services/capa";
import { authorize } from "@/lib/session";

const text = (form: FormData, key: string) => String(form.get(key) ?? "");

export async function saveInvestigationAction(_: ActionState, form: FormData) {
  const id = text(form, "id");
  return runAction(`/incidents/${id}`, async () => {
    const user = await authorize("investigations.manage");
    await saveInvestigation(user, id, {
      factors: form.getAll("factors"),
      fiveWhys: form.getAll("why").join("\n"),
      rootCause: text(form, "rootCause"),
    });
    return {};
  });
}

export async function addActionAction(_: ActionState, form: FormData) {
  const id = text(form, "id");
  return runAction(`/incidents/${id}`, async () => {
    const user = await authorize("actions.create");
    await addAction(user, id, {
      text: text(form, "text"),
      ownerId: text(form, "ownerId"),
      dueDate: text(form, "dueDate"),
    });
    return {};
  });
}

// Used on the incident page and the actions list. Only the fields present are sent.
export async function updateActionAction(_: ActionState, form: FormData) {
  const id = text(form, "id");
  return runAction(`/incidents/${id}`, async () => {
    const user = await authorize("actions.update");
    const patch: Record<string, string> = {};
    for (const key of ["actionId", "status", "verificationNote", "text", "ownerId", "dueDate"]) {
      const value = form.get(key);
      if (typeof value === "string") patch[key] = value;
    }
    await updateAction(user, id, patch);
    return {};
  });
}
