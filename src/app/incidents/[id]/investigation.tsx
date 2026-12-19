import { getLocale, getTranslations } from "next-intl/server";

import { saveInvestigationAction } from "@/app/actions/capa";
import { ActionForm } from "@/components/action-form";
import { Card } from "@/components/ui/card";
import { Checkbox, Field, Input } from "@/components/ui/form-fields";
import { formatDateTime } from "@/lib/dates";
import { FACTORS } from "@/lib/validation";

type Saved = {
  factors: string[];
  fiveWhys: string;
  rootCause: string;
  updatedAt: Date;
  updatedBy: { name: string };
} | null;

export async function InvestigationCard({
  incidentId,
  saved,
  editable,
}: {
  incidentId: string;
  saved: Saved;
  editable: boolean;
}) {
  const [t, locale] = await Promise.all([getTranslations("investigation"), getLocale()]);
  const lines = saved?.fiveWhys ? saved.fiveWhys.split("\n") : [];
  // Five boxes; anything longer saved through the API stays in the last one.
  const whys = [...lines.slice(0, 4), lines.slice(4).join(" ")];

  return (
    <Card className="space-y-3">
      <h2 className="font-semibold">{t("title")}</h2>
      {saved && (
        <p className="text-sm text-muted-foreground">
          {t("savedBy", {
            name: saved.updatedBy.name,
            when: formatDateTime(saved.updatedAt, locale),
          })}
        </p>
      )}

      {editable ? (
        <ActionForm action={saveInvestigationAction} submitLabel={t("save")} keepValues>
          <input type="hidden" name="id" value={incidentId} />
          <div key={saved?.updatedAt.getTime() ?? 0} className="space-y-3">
            <fieldset>
              <legend className="text-sm font-medium">{t("factors")}</legend>
              <div className="flex flex-wrap gap-x-5">
                {FACTORS.map((factor) => (
                  <Checkbox
                    key={factor}
                    name="factors"
                    value={factor}
                    defaultChecked={saved?.factors.includes(factor)}
                    label={t(`factor.${factor}`)}
                  />
                ))}
              </div>
            </fieldset>
            {Array.from({ length: 5 }, (_, i) => (
              <Field key={i} label={t("why", { number: i + 1 })}>
                <Input name="why" defaultValue={whys[i] ?? ""} maxLength={700} />
              </Field>
            ))}
            <Field label={t("rootCause")}>
              <textarea
                name="rootCause"
                defaultValue={saved?.rootCause ?? ""}
                maxLength={2000}
                rows={3}
                className="w-full rounded-md border border-input bg-background p-3 text-base font-normal"
              />
            </Field>
          </div>
        </ActionForm>
      ) : saved ? (
        <dl className="space-y-2 text-sm">
          <div>
            <dt className="text-muted-foreground">{t("factors")}</dt>
            <dd>{saved.factors.map((f) => t(`factor.${f}`)).join(", ") || t("none")}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{t("fiveWhys")}</dt>
            <dd className="whitespace-pre-wrap">{saved.fiveWhys || t("none")}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{t("rootCause")}</dt>
            <dd className="whitespace-pre-wrap">{saved.rootCause || t("none")}</dd>
          </div>
        </dl>
      ) : (
        <p className="text-sm">{t("notYet")}</p>
      )}
    </Card>
  );
}
