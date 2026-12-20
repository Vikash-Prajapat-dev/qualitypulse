import { getLocale, getTranslations } from "next-intl/server";

import { saveMonthAction } from "@/app/actions/monthly";
import { localName } from "@/lib/builtin-names";
import { ActionForm } from "@/components/action-form";
import { AppHeader } from "@/components/app-header";
import { chosenMonth, MonthPicker } from "@/components/month-tools";
import { Card } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/form-fields";
import { addMonths, currentMonth } from "@/lib/indicators";
import { getMonthEntry } from "@/lib/services/monthly";
import { requirePage } from "@/lib/session";

export default async function EntryPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const user = await requirePage("indicators.manage");
  // Figures are usually entered once a month has ended.
  const month = chosenMonth((await searchParams).month, addMonths(currentMonth(), -1));
  const [locale, t, common, indicators, { indicators: rows, departments }] = await Promise.all([
    getLocale(),
    getTranslations("monthly"),
    getTranslations("common"),
    getTranslations("indicators"),
    getMonthEntry(month),
  ]);
  const count = { type: "number", min: "0", step: "1" } as const;

  return (
    <>
      <AppHeader user={user} />
      <main className="mx-auto max-w-3xl space-y-4 p-4">
        <h1 className="text-xl font-semibold">{t("entryTitle", { month })}</h1>
        <p className="text-sm text-muted-foreground">{indicators("note")}</p>
        <MonthPicker month={month} />

        {/* A new month gets a new form. */}
        <ActionForm key={month} action={saveMonthAction} submitLabel={common("save")} keepValues>
          <input type="hidden" name="month" value={month} />
          {rows.map((indicator) => {
            const value = indicator.values[0];
            return (
              <Card key={indicator.id} className="p-4">
                <fieldset className="grid gap-3 sm:grid-cols-2">
                  <legend className="mb-2 font-semibold">
                    {localName(indicator.name, locale)}
                    {indicator.department && ` (${localName(indicator.department.name, locale)})`}
                  </legend>
                  <Field label={localName(indicator.numeratorLabel, locale)}>
                    <Input
                      {...count}
                      name={`numerator.${indicator.id}`}
                      defaultValue={value?.numerator ?? ""}
                    />
                  </Field>
                  <Field label={localName(indicator.denominatorLabel, locale)}>
                    <Input
                      {...count}
                      name={`denominator.${indicator.id}`}
                      defaultValue={value?.denominator ?? ""}
                    />
                  </Field>
                  <Field label={t("note")} className="sm:col-span-2">
                    <Input
                      name={`note.${indicator.id}`}
                      defaultValue={value?.note ?? ""}
                      maxLength={500}
                    />
                  </Field>
                </fieldset>
              </Card>
            );
          })}

          <Card className="space-y-2 p-4">
            <h2 className="font-semibold">{t("patientDays")}</h2>
            <p className="text-sm text-muted-foreground">{t("patientDaysHelp")}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {departments.map((department) => (
                <Field key={department.id} label={localName(department.name, locale)}>
                  <Input
                    {...count}
                    name={`days.${department.id}`}
                    defaultValue={department.patientDays[0]?.patientDays ?? ""}
                  />
                </Field>
              ))}
            </div>
          </Card>
        </ActionForm>
      </main>
    </>
  );
}
