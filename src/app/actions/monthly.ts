"use server";

import { AppError } from "@/lib/errors";
import { runAction, type ActionState } from "@/lib/run-action";
import { saveMonth } from "@/lib/services/monthly";
import { authorize } from "@/lib/session";

// Fields are named numerator.<id>, denominator.<id>, note.<id> and days.<department id>.
export async function saveMonthAction(_: ActionState, form: FormData) {
  return runAction("/indicators/entry", async () => {
    const user = await authorize("indicators.manage");
    const text = (key: string) => String(form.get(key) ?? "").trim();
    const ids = (prefix: string) =>
      [...form.keys()].filter((k) => k.startsWith(prefix)).map((k) => k.slice(prefix.length));

    const values = ids("numerator.").flatMap((indicatorId) => {
      const numerator = text(`numerator.${indicatorId}`);
      const denominator = text(`denominator.${indicatorId}`);
      if (!numerator && !denominator) return []; // not entered yet
      if (!numerator || !denominator) throw new AppError("INCOMPLETE_ROW");
      return [
        {
          indicatorId,
          numerator: Number(numerator),
          denominator: Number(denominator),
          note: text(`note.${indicatorId}`),
        },
      ];
    });
    const patientDays = ids("days.").flatMap((departmentId) => {
      const days = text(`days.${departmentId}`);
      return days ? [{ departmentId, patientDays: Number(days) }] : [];
    });

    await saveMonth(user.id, { month: text("month"), values, patientDays });
    return {};
  });
}
