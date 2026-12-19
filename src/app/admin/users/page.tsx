import { getTranslations } from "next-intl/server";

import { saveUserAction } from "@/app/actions/admin";
import { ActionForm } from "@/components/action-form";
import { AppHeader } from "@/components/app-header";
import { Card } from "@/components/ui/card";
import { Checkbox, Field, Input, Select } from "@/components/ui/form-fields";
import { listDepartments } from "@/lib/services/departments";
import { listUsers } from "@/lib/services/users";
import { requirePage } from "@/lib/session";
import { roleSchema } from "@/lib/validation";

export default async function UsersPage() {
  const user = await requirePage("users.manage");
  const [t, common, roles, departments, users] = await Promise.all([
    getTranslations("users"),
    getTranslations("common"),
    getTranslations("roles"),
    listDepartments(),
    listUsers(),
  ]);

  const fields = (existing?: (typeof users)[number]) => (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label={common("name")}>
        <Input name="name" defaultValue={existing?.name} maxLength={120} required />
      </Field>
      <Field label={t("role")}>
        <Select name="role" defaultValue={existing?.role ?? "HOD"}>
          {roleSchema.options.map((role) => (
            <option key={role} value={role}>
              {roles(role)}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={common("department")}>
        <Select name="departmentId" defaultValue={existing?.departmentId ?? ""}>
          <option value="">{t("noDepartment")}</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={existing ? t("newPassword") : t("password")}>
        <Input name="password" type="password" autoComplete="new-password" minLength={8} required={!existing} />
      </Field>
    </div>
  );

  return (
    <>
      <AppHeader user={user} />
      <main className="mx-auto max-w-3xl space-y-4 p-4">
        <h1 className="text-xl font-semibold">{t("title")}</h1>
        <Card>
          <details>
            <summary className="cursor-pointer font-semibold">{t("add")}</summary>
            <div className="pt-3">
              <ActionForm action={saveUserAction} submitLabel={common("add")}>
                <Field label={t("phone")}>
                  <Input name="phone" type="tel" inputMode="numeric" autoComplete="off" required />
                </Field>
                {fields()}
              </ActionForm>
            </div>
          </details>
        </Card>
        {users.map((item) => (
          <Card key={item.id}>
            <details>
              <summary className="cursor-pointer font-semibold">
                {item.name}
                <span className="block text-sm font-normal text-muted-foreground">
                  {item.phone} · {roles(item.role)} ·{" "}
                  {item.active ? common("active") : common("inactive")}
                </span>
              </summary>
              <div className="pt-3">
                <ActionForm action={saveUserAction} submitLabel={common("save")}>
                  <input type="hidden" name="id" value={item.id} />
                  {fields(item)}
                  <Checkbox name="active" label={common("active")} defaultChecked={item.active} />
                </ActionForm>
              </div>
            </details>
          </Card>
        ))}
      </main>
    </>
  );
}
