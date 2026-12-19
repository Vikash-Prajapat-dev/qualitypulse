import type { ActionStatus, IncidentStatus } from "@prisma/client";
import { getTranslations } from "next-intl/server";

import { addActionAction, updateActionAction } from "@/app/actions/capa";
import { ActionForm } from "@/components/action-form";
import { Card } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/form-fields";
import { canAddActions, checkActionMove, daysOverdue } from "@/lib/actions";
import { dateOnly, todayInIndia } from "@/lib/dates";
import { listActionOwners } from "@/lib/services/capa";
import type { Viewer } from "@/lib/services/incidents";

type Action = {
  id: string;
  text: string;
  status: ActionStatus;
  dueDate: Date;
  doneOn: Date | null;
  verificationNote: string | null;
  owner: { id: string; name: string };
};

export async function ActionsCard({
  viewer,
  incidentId,
  status,
  actions,
}: {
  viewer: Viewer;
  incidentId: string;
  status: IncidentStatus;
  actions: Action[];
}) {
  const open = status !== "CLOSED";
  const manage = open && viewer.role === "QUALITY";
  const [t, roles, owners] = await Promise.all([
    getTranslations("capa"),
    getTranslations("roles"),
    manage ? listActionOwners() : [],
  ]);
  const today = todayInIndia();

  const allowed = (action: Action, to: ActionStatus) =>
    open &&
    checkActionMove(action.status, to, {
      role: viewer.role,
      isOwner: action.owner.id === viewer.id,
    }) === null;

  const hidden = (action: Action, to?: ActionStatus) => (
    <>
      <input type="hidden" name="id" value={incidentId} />
      <input type="hidden" name="actionId" value={action.id} />
      {to && <input type="hidden" name="status" value={to} />}
    </>
  );

  const fields = (action?: Action) => (
    <>
      <Field label={t("text")}>
        <Input name="text" defaultValue={action?.text} minLength={5} maxLength={1000} required />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("owner")}>
          <Select name="ownerId" defaultValue={action?.owner.id ?? ""} required>
            <option value="" disabled>
              {t("chooseOwner")}
            </option>
            {owners.map((owner) => (
              <option key={owner.id} value={owner.id}>
                {owner.name} ({roles(owner.role)})
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("dueDate")}>
          <Input
            type="date"
            name="dueDate"
            defaultValue={action ? dateOnly(action.dueDate) : ""}
            min={action ? undefined : today}
            required
          />
        </Field>
      </div>
    </>
  );

  return (
    <Card className="space-y-3">
      <h2 className="font-semibold">{t("title")}</h2>
      {actions.length === 0 && <p className="text-sm">{t("none")}</p>}

      <ul className="space-y-3">
        {actions.map((action) => (
          <li key={action.id} className="space-y-2 rounded-md border p-3 text-sm">
            <p className="font-medium">{action.text}</p>
            <p className="text-muted-foreground">
              {action.owner.name} · {t("due", { date: dateOnly(action.dueDate) })} ·{" "}
              {t(`status.${action.status}`)}
              {action.doneOn && ` · ${t("doneOn", { date: dateOnly(action.doneOn) })}`}
            </p>
            {daysOverdue(action, today) > 0 && (
              <p className="font-semibold text-destructive">
                {t("daysOverdue", { count: daysOverdue(action, today) })}
              </p>
            )}
            {action.verificationNote && <p>{t("checked", { note: action.verificationNote })}</p>}

            {/* Keys give each step its own form, so messages do not carry over. */}
            {allowed(action, "DONE") && (
              <ActionForm key="done" action={updateActionAction} submitLabel={t("markDone")}>
                {hidden(action, "DONE")}
              </ActionForm>
            )}
            {allowed(action, "VERIFIED") && (
              <ActionForm
                key="verify"
                action={updateActionAction}
                submitLabel={t("verify")}
                keepValues
              >
                {hidden(action, "VERIFIED")}
                <Field label={t("note")}>
                  <Input name="verificationNote" minLength={5} maxLength={1000} required />
                </Field>
              </ActionForm>
            )}
            {allowed(action, "OPEN") && (
              <ActionForm
                key="reopen"
                action={updateActionAction}
                submitLabel={t("reopen")}
                variant="outline"
              >
                {hidden(action, "OPEN")}
              </ActionForm>
            )}
            {manage && action.status === "OPEN" && (
              <details>
                <summary className="cursor-pointer text-primary">{t("edit")}</summary>
                <ActionForm
                  action={updateActionAction}
                  submitLabel={t("saveChanges")}
                  variant="outline"
                  keepValues
                >
                  {hidden(action)}
                  <div
                    key={[action.text, action.owner.id, dateOnly(action.dueDate)].join()}
                    className="mt-2 space-y-3"
                  >
                    {fields(action)}
                  </div>
                </ActionForm>
              </details>
            )}
          </li>
        ))}
      </ul>

      {manage &&
        (canAddActions(status) ? (
          <div className="space-y-2 border-t pt-3">
            <h3 className="text-sm font-semibold">{t("add")}</h3>
            <ActionForm action={addActionAction} submitLabel={t("addButton")} keepValues>
              <input type="hidden" name="id" value={incidentId} />
              {/* A new key empties the boxes once the action is saved. */}
              <div key={actions.length} className="space-y-3">
                {fields()}
              </div>
            </ActionForm>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">{t("addWhen")}</p>
        ))}
    </Card>
  );
}
