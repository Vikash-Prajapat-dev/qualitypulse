import type { Indicator } from "@prisma/client";
import { getTranslations } from "next-intl/server";

import { importIndicatorsAction, saveIndicatorAction } from "@/app/actions/admin";
import { ActionForm } from "@/components/action-form";
import { AppHeader } from "@/components/app-header";
import { Card } from "@/components/ui/card";
import { Checkbox, Field, Input, Select } from "@/components/ui/form-fields";
import { listDepartments } from "@/lib/services/departments";
import { listIndicators } from "@/lib/services/indicators";
import { requirePage } from "@/lib/session";

export default async function IndicatorsPage() {
  const user = await requirePage("indicators.manage");
  const [t, common, departments, indicators] = await Promise.all([
    getTranslations("indicators"),
    getTranslations("common"),
    listDepartments(),
    listIndicators(),
  ]);

  const fields = (indicator?: Indicator) => (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label={common("name")} className="sm:col-span-2">
        <Input name="name" defaultValue={indicator?.name} maxLength={120} required />
      </Field>
      <Field label={t("numeratorLabel")}>
        <Input name="numeratorLabel" defaultValue={indicator?.numeratorLabel} maxLength={120} required />
      </Field>
      <Field label={t("denominatorLabel")}>
        <Input name="denominatorLabel" defaultValue={indicator?.denominatorLabel} maxLength={120} required />
      </Field>
      <Field label={t("scale")}>
        <Select name="scale" defaultValue={indicator?.scale ?? 100}>
          <option value="100">{t("per100")}</option>
          <option value="1000">{t("per1000")}</option>
        </Select>
      </Field>
      <Field label={t("goodDirection")}>
        <Select name="goodDirection" defaultValue={indicator?.goodDirection ?? "LOW"}>
          <option value="LOW">{t("low")}</option>
          <option value="HIGH">{t("high")}</option>
        </Select>
      </Field>
      <Field label={t("target")}>
        <Input name="target" type="number" min="0" step="any" defaultValue={indicator?.target ?? ""} />
      </Field>
      <Field label={common("department")}>
        <Select name="departmentId" defaultValue={indicator?.departmentId ?? ""}>
          <option value="">{t("wholeHospital")}</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </Select>
      </Field>
    </div>
  );

  return (
    <>
      <AppHeader user={user} />
      <main className="mx-auto max-w-3xl space-y-4 p-4">
        <h1 className="text-xl font-semibold">{t("title")}</h1>
        <p className="rounded-md border border-primary bg-accent p-3 text-sm text-accent-foreground">
          {t("note")}
        </p>
        <Card className="space-y-3">
          <p className="text-sm text-muted-foreground">{t("importHelp")}</p>
          <ActionForm action={importIndicatorsAction} submitLabel={t("import")} variant="outline" />
        </Card>
        <Card>
          <details>
            <summary className="cursor-pointer font-semibold">{t("add")}</summary>
            <div className="pt-3">
              <ActionForm action={saveIndicatorAction} submitLabel={common("add")}>
                <Field label={t("code")}>
                  <Input name="code" pattern="[A-Za-z0-9_]{2,30}" title={t("codeHelp")} required />
                </Field>
                {fields()}
              </ActionForm>
            </div>
          </details>
        </Card>
        {indicators.map((indicator) => (
          <Card key={indicator.id}>
            <details>
              <summary className="cursor-pointer font-semibold">
                {indicator.name}
                <span className="block text-sm font-normal text-muted-foreground">
                  {indicator.code} · {indicator.active ? common("active") : common("inactive")}
                </span>
              </summary>
              <div className="pt-3">
                <ActionForm action={saveIndicatorAction} submitLabel={common("save")}>
                  <input type="hidden" name="id" value={indicator.id} />
                  {fields(indicator)}
                  <Checkbox name="active" label={common("active")} defaultChecked={indicator.active} />
                </ActionForm>
              </div>
            </details>
          </Card>
        ))}
      </main>
    </>
  );
}
