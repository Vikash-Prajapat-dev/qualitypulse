"use server";

import { revalidatePath } from "next/cache";

import { toAppError, type ErrorCode } from "@/lib/errors";
import { saveDepartment } from "@/lib/services/departments";
import { saveIncidentType } from "@/lib/services/incident-types";
import { createIndicator, importIndicators, updateIndicator } from "@/lib/services/indicators";
import { createUser, updateUser } from "@/lib/services/users";
import { authorize } from "@/lib/session";

export type ActionState = { ok?: true; added?: number; error?: ErrorCode };

const text = (form: FormData, key: string) => {
  const value = form.get(key);
  return typeof value === "string" ? value : "";
};
const id = (form: FormData) => text(form, "id") || null;

async function run(path: string, work: () => Promise<Omit<ActionState, "ok">>) {
  try {
    const result = await work();
    revalidatePath(path);
    return { ok: true, ...result } as ActionState;
  } catch (error) {
    return { error: toAppError(error).code } as ActionState;
  }
}

export async function saveDepartmentAction(_: ActionState, form: FormData) {
  return run("/admin/departments", async () => {
    const user = await authorize("departments.manage");
    await saveDepartment(user.id, id(form), {
      name: text(form, "name"),
      patientDaysNote: text(form, "patientDaysNote"),
    });
    return {};
  });
}

export async function saveIncidentTypeAction(_: ActionState, form: FormData) {
  return run("/admin/incident-types", async () => {
    const user = await authorize("incidentTypes.manage");
    await saveIncidentType(user.id, id(form), {
      name: text(form, "name"),
      // A new type starts active; the edit form has a checkbox.
      active: !id(form) || form.has("active"),
    });
    return {};
  });
}

export async function saveUserAction(_: ActionState, form: FormData) {
  return run("/admin/users", async () => {
    const actor = await authorize("users.manage");
    const userId = id(form);
    const fields = {
      name: text(form, "name"),
      role: text(form, "role"),
      departmentId: text(form, "departmentId"),
      password: text(form, "password"),
    };
    if (userId) {
      await updateUser(actor.id, userId, { ...fields, active: form.has("active") });
    } else {
      await createUser(actor.id, { ...fields, phone: text(form, "phone") });
    }
    return {};
  });
}

export async function saveIndicatorAction(_: ActionState, form: FormData) {
  return run("/admin/indicators", async () => {
    const user = await authorize("indicators.manage");
    const indicatorId = id(form);
    const target = text(form, "target").trim();
    const fields = {
      name: text(form, "name"),
      numeratorLabel: text(form, "numeratorLabel"),
      denominatorLabel: text(form, "denominatorLabel"),
      scale: Number(text(form, "scale")),
      goodDirection: text(form, "goodDirection"),
      target: target === "" ? null : Number(target),
      departmentId: text(form, "departmentId"),
      active: !indicatorId || form.has("active"),
    };
    if (indicatorId) await updateIndicator(user.id, indicatorId, fields);
    else await createIndicator(user.id, { ...fields, code: text(form, "code") });
    return {};
  });
}

export async function importIndicatorsAction(_: ActionState) {
  return run("/admin/indicators", async () => {
    const user = await authorize("indicators.manage");
    const { added } = await importIndicators(user.id);
    return { added };
  });
}
