import { getTranslations } from "next-intl/server";

import { saveDepartmentAction } from "@/app/actions/admin";
import { ActionForm } from "@/components/action-form";
import { AppHeader } from "@/components/app-header";
import { Card } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/form-fields";
import { listDepartments } from "@/lib/services/departments";
import { requirePage } from "@/lib/session";

export default async function DepartmentsPage() {
  const user = await requirePage("departments.manage");
  const [t, common, departments] = await Promise.all([
    getTranslations("departments"),
    getTranslations("common"),
    listDepartments(),
  ]);

  const fields = (name = "", note = "") => (
    <>
      <Field label={common("name")}>
        <Input name="name" defaultValue={name} maxLength={120} required />
      </Field>
      <Field label={t("patientDaysNote")}>
        <Input name="patientDaysNote" defaultValue={note} maxLength={500} />
      </Field>
    </>
  );

  return (
    <>
      <AppHeader user={user} />
      <main className="mx-auto max-w-3xl space-y-4 p-4">
        <h1 className="text-xl font-semibold">{t("title")}</h1>
        <Card className="space-y-3">
          <h2 className="font-semibold">{t("add")}</h2>
          <ActionForm action={saveDepartmentAction} submitLabel={common("add")}>
            {fields()}
          </ActionForm>
        </Card>
        {departments.map((department) => (
          <Card key={department.id}>
            <ActionForm action={saveDepartmentAction} submitLabel={common("save")} variant="outline">
              <input type="hidden" name="id" value={department.id} />
              {fields(department.name, department.patientDaysNote ?? "")}
            </ActionForm>
          </Card>
        ))}
      </main>
    </>
  );
}
