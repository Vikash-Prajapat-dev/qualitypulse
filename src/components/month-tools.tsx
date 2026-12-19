import { getTranslations } from "next-intl/server";

import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form-fields";
import { currentMonth } from "@/lib/indicators";
import { monthSchema } from "@/lib/validation";

// The month in the address, or the fallback if it is missing or nonsense.
export function chosenMonth(value: string | undefined, fallback: string): string {
  return monthSchema.safeParse(value).success ? value! : fallback;
}

export async function MonthPicker({ month }: { month: string }) {
  const t = await getTranslations("monthly");
  return (
    <form key={month} className="flex flex-wrap items-end gap-3 print:hidden">
      <Field label={t("month")}>
        <Input type="month" name="month" defaultValue={month} max={currentMonth()} required />
      </Field>
      <Button type="submit" variant="outline">
        {t("show")}
      </Button>
    </form>
  );
}
