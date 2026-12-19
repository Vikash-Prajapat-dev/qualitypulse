import { getTranslations } from "next-intl/server";

import { saveIncidentTypeAction } from "@/app/actions/admin";
import { ActionForm } from "@/components/action-form";
import { AppHeader } from "@/components/app-header";
import { Card } from "@/components/ui/card";
import { Checkbox, Field, Input } from "@/components/ui/form-fields";
import { listIncidentTypes } from "@/lib/services/incident-types";
import { requirePage } from "@/lib/session";
import { SEVERITY_SCALE } from "@/lib/severity";

export default async function IncidentTypesPage() {
  const user = await requirePage("incidentTypes.manage");
  const [t, common, severity, types] = await Promise.all([
    getTranslations("incidentTypes"),
    getTranslations("common"),
    getTranslations("severity"),
    listIncidentTypes(),
  ]);

  return (
    <>
      <AppHeader user={user} />
      <main className="mx-auto max-w-3xl space-y-4 p-4">
        <h1 className="text-xl font-semibold">{t("title")}</h1>
        <Card className="space-y-3">
          <h2 className="font-semibold">{t("add")}</h2>
          <ActionForm action={saveIncidentTypeAction} submitLabel={common("add")}>
            <Field label={common("name")}>
              <Input name="name" maxLength={120} required />
            </Field>
          </ActionForm>
        </Card>
        {types.map((type) => (
          <Card key={type.id}>
            <ActionForm action={saveIncidentTypeAction} submitLabel={common("save")} variant="outline">
              <input type="hidden" name="id" value={type.id} />
              <Field label={common("name")}>
                <Input name="name" defaultValue={type.name} maxLength={120} required />
              </Field>
              <Checkbox name="active" label={common("active")} defaultChecked={type.active} />
            </ActionForm>
          </Card>
        ))}
        <Card className="space-y-3">
          <h2 className="font-semibold">{t("severityTitle")}</h2>
          <dl className="space-y-2 text-sm">
            {SEVERITY_SCALE.map((level) => (
              <div key={level}>
                <dt className={level === "SENTINEL" ? "font-semibold text-destructive" : "font-semibold"}>
                  {severity(`${level}.name`)}
                </dt>
                <dd className="text-muted-foreground">{severity(`${level}.description`)}</dd>
              </div>
            ))}
          </dl>
        </Card>
      </main>
    </>
  );
}
