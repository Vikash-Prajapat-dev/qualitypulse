import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";

import { updateIncidentAction } from "@/app/actions/incidents";
import { ActionForm } from "@/components/action-form";
import { AppHeader } from "@/components/app-header";
import { SeverityBadge } from "@/components/severity-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Select } from "@/components/ui/form-fields";
import { daysOverdue } from "@/lib/actions";
import { dateOnly, formatDateTime, todayInIndia } from "@/lib/dates";
import { AppError } from "@/lib/errors";
import { STATUSES } from "@/lib/incident-status";
import { listDepartments } from "@/lib/services/departments";
import { listIncidentTypes } from "@/lib/services/incident-types";
import { getIncident, listOwners, movesFor } from "@/lib/services/incidents";
import { requirePage } from "@/lib/session";
import { SEVERITY_SCALE } from "@/lib/severity";

export default async function IncidentPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePage("incidents.read");
  const { id } = await params;
  const incident = await getIncident(user, id).catch((error) => {
    if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
    throw error;
  });

  const triage = user.role === "QUALITY" && incident.status !== "CLOSED";
  const [t, status, severity, roles, common, errors, locale, departments, types, owners] =
    await Promise.all([
      getTranslations("incidents"),
      getTranslations("status"),
      getTranslations("severity"),
      getTranslations("roles"),
      getTranslations("common"),
      getTranslations("errors"),
      getLocale(),
      triage ? listDepartments() : [],
      triage ? listIncidentTypes() : [],
      triage ? listOwners(incident.department.id) : [],
    ]);
  const moves = movesFor(user, incident);
  const today = todayInIndia();
  const reportedBy = incident.anonymous
    ? t("anonymous")
    : user.role === "QUALITY"
      ? (incident.reporter?.name ?? t("noName"))
      : null;

  const facts: [string, string | null | undefined][] = [
    [t("type"), incident.type.name],
    [common("department"), incident.department.name],
    [t("occurred"), formatDateTime(incident.occurredAt, locale)],
    [t("reported"), formatDateTime(incident.reportedAt, locale)],
    [t("owner"), incident.owner?.name ?? t("unassigned")],
    [t("closed"), incident.closedAt && formatDateTime(incident.closedAt, locale)],
    [t("patientRef"), incident.patientRef],
    [t("reportedBy"), reportedBy],
    [t("contact"), incident.reporterContact],
  ];

  return (
    <>
      <AppHeader user={user} />
      <main className="mx-auto max-w-3xl space-y-4 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-semibold">{t("incident", { number: incident.number })}</h1>
          <SeverityBadge
            severity={incident.severity}
            label={severity(`${incident.severity}.name`)}
          />
        </div>

        <Card className="space-y-3">
          <p className="whitespace-pre-wrap">{incident.description}</p>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            {facts
              .filter(([, value]) => value)
              .map(([label, value]) => (
                <div key={label} className="contents">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
          </dl>
          {incident.photoUrl && (
            // Served only to signed-in users, so the Next image cache is not used.
            <img src={incident.photoUrl} alt={t("photo")} className="max-h-96 rounded-md" />
          )}
        </Card>

        <Card className="space-y-3">
          <h2 className="font-semibold">{t("status")}</h2>
          <ol className="flex flex-wrap gap-2 text-xs">
            {STATUSES.map((value) => (
              <li
                key={value}
                aria-current={value === incident.status ? "step" : undefined}
                className="rounded-full border px-2 py-1 aria-[current=step]:border-primary aria-[current=step]:bg-primary aria-[current=step]:text-primary-foreground"
              >
                {status(value)}
              </li>
            ))}
          </ol>
          {/* Keyed by both ends so each move gets a fresh form. */}
          {moves.map(({ to, problem }) => (
            <div key={`${incident.status}>${to}`}>
              {problem ? (
                <div className="space-y-1">
                  <Button type="button" variant="outline" disabled>
                    {t("moveTo", { status: status(to) })}
                  </Button>
                  <p className="text-sm text-muted-foreground">{errors(problem)}</p>
                </div>
              ) : (
                <ActionForm
                  action={updateIncidentAction}
                  submitLabel={t("moveTo", { status: status(to) })}
                  variant={
                    STATUSES.indexOf(to) > STATUSES.indexOf(incident.status)
                      ? "default"
                      : "outline"
                  }
                >
                  <input type="hidden" name="id" value={incident.id} />
                  <input type="hidden" name="status" value={to} />
                </ActionForm>
              )}
            </div>
          ))}
        </Card>

        {triage && (
          <Card className="space-y-3">
            <h2 className="font-semibold">{t("triageTitle")}</h2>
            <ActionForm action={updateIncidentAction} submitLabel={common("save")}>
              <input type="hidden" name="id" value={incident.id} />
              {/* Keyed by the saved values so the lists show them after saving. */}
              <div
                key={[
                  incident.severity,
                  incident.type.id,
                  incident.department.id,
                  incident.owner?.id,
                ].join()}
                className="grid gap-3 sm:grid-cols-2"
              >
                <Field label={t("severity")}>
                  <Select name="severity" defaultValue={incident.severity}>
                    {SEVERITY_SCALE.map((value) => (
                      <option key={value} value={value}>
                        {severity(`${value}.name`)}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label={t("type")}>
                  <Select name="typeId" defaultValue={incident.type.id}>
                    {types
                      .filter((type) => type.active || type.id === incident.type.id)
                      .map((type) => (
                        <option key={type.id} value={type.id}>
                          {type.name}
                        </option>
                      ))}
                  </Select>
                </Field>
                <Field label={common("department")}>
                  <Select name="departmentId" defaultValue={incident.department.id}>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label={t("owner")}>
                  <Select name="ownerId" defaultValue={incident.owner?.id ?? ""}>
                    <option value="">{t("unassigned")}</option>
                    {owners.map((owner) => (
                      <option key={owner.id} value={owner.id}>
                        {owner.name} ({roles(owner.role)})
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
            </ActionForm>
          </Card>
        )}

        <Card className="space-y-3">
          <h2 className="font-semibold">{t("actions")}</h2>
          {incident.actions.length === 0 && <p className="text-sm">{t("noActions")}</p>}
          <ul className="space-y-2">
            {incident.actions.map((action) => (
              <li key={action.id} className="rounded-md border p-3 text-sm">
                <p>{action.text}</p>
                <p className="text-muted-foreground">
                  {action.owner.name} · {t("due", { date: dateOnly(action.dueDate) })} ·{" "}
                  {t(`actionStatus.${action.status}`)}
                </p>
                {daysOverdue(action, today) > 0 && (
                  <p className="font-semibold text-destructive">
                    {t("daysOverdue", { count: daysOverdue(action, today) })}
                  </p>
                )}
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted-foreground">{t("actionsLater")}</p>
        </Card>
      </main>
    </>
  );
}
