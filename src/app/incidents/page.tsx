import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";

import { localName } from "@/lib/builtin-names";
import { AppHeader } from "@/components/app-header";
import { SeverityBadge } from "@/components/severity-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox, Field, Select } from "@/components/ui/form-fields";
import { formatDateTime } from "@/lib/dates";
import { STATUSES } from "@/lib/incident-status";
import { listDepartments } from "@/lib/services/departments";
import { listIncidents } from "@/lib/services/incidents";
import { requirePage } from "@/lib/session";
import { SEVERITY_SCALE } from "@/lib/severity";
import { incidentFilterSchema } from "@/lib/validation";

type Search = Record<string, string | undefined>;

export default async function IncidentsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const user = await requirePage("incidents.read");
  const search = await searchParams;

  // Open incidents unless asked otherwise; a mangled address falls back to that too.
  const chosen = search.status ?? "OPEN";
  const raw = Object.fromEntries(
    Object.entries({ ...search, status: chosen === "ALL" ? "" : chosen }).filter(([, v]) => v),
  ) as Record<string, string>;
  const filter = incidentFilterSchema.safeParse(raw).success ? raw : { status: "OPEN" };

  const [t, status, severity, common, locale, departments, result] = await Promise.all([
    getTranslations("incidents"),
    getTranslations("status"),
    getTranslations("severity"),
    getTranslations("common"),
    getLocale(),
    user.role === "HOD" ? [] : listDepartments(),
    listIncidents(user, filter),
  ]);

  const pages = Math.max(1, Math.ceil(result.total / result.pageSize));
  const pageLink = (page: number) =>
    `/incidents?${new URLSearchParams({ ...raw, status: chosen, page: String(page) })}`;

  return (
    <>
      <AppHeader user={user} />
      <main className="mx-auto max-w-3xl space-y-4 p-4">
        <h1 className="text-xl font-semibold">{t("title")}</h1>
        <nav className="flex flex-wrap gap-4 text-sm font-medium text-primary underline">
          <Link href="/incidents?status=NEW">{t("triage")}</Link>
          <Link href="/incidents">{t("open")}</Link>
          <Link href="/incidents?status=ALL">{t("all")}</Link>
        </nav>

        <Card>
          <form key={JSON.stringify(search)} className="grid gap-3 sm:grid-cols-3">
            <Field label={t("status")}>
              <Select name="status" defaultValue={chosen}>
                <option value="OPEN">{t("open")}</option>
                <option value="ALL">{t("all")}</option>
                {STATUSES.map((value) => (
                  <option key={value} value={value}>
                    {status(value)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t("severity")}>
              <Select name="severity" defaultValue={search.severity ?? ""}>
                <option value="">{t("all")}</option>
                {SEVERITY_SCALE.map((value) => (
                  <option key={value} value={value}>
                    {severity(`${value}.name`)}
                  </option>
                ))}
              </Select>
            </Field>
            {user.role !== "HOD" && (
              <Field label={common("department")}>
                <Select name="departmentId" defaultValue={search.departmentId ?? ""}>
                  <option value="">{t("all")}</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {localName(d.name, locale)}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            <Checkbox
              name="overdue"
              value="1"
              defaultChecked={search.overdue === "1"}
              label={t("onlyOverdue")}
            />
            <Button type="submit" variant="outline">
              {t("filter")}
            </Button>
          </form>
        </Card>

        <p className="text-sm text-muted-foreground">{t("count", { count: result.total })}</p>

        <ul className="space-y-3">
          {result.incidents.map((incident) => (
            <li key={incident.id}>
              <Link href={`/incidents/${incident.id}`} className="block">
                <Card
                  className={
                    incident.severity === "SENTINEL"
                      ? "space-y-2 border-red-700 p-4"
                      : "space-y-2 p-4"
                  }
                >
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="font-semibold">#{incident.number}</span>
                    <SeverityBadge
                      severity={incident.severity}
                      label={severity(`${incident.severity}.name`)}
                    />
                    <span>{status(incident.status)}</span>
                    {incident.overdueActions > 0 && (
                      <span className="font-semibold text-destructive">
                        {t("overdueCount", { count: incident.overdueActions })}
                      </span>
                    )}
                  </div>
                  <p className="line-clamp-2">{incident.description}</p>
                  <p className="text-sm text-muted-foreground">
                    {localName(incident.type.name, locale)} · {localName(incident.department.name, locale)} ·{" "}
                    {formatDateTime(incident.reportedAt, locale)} ·{" "}
                    {incident.owner?.name ?? t("unassigned")}
                  </p>
                </Card>
              </Link>
            </li>
          ))}
        </ul>

        {pages > 1 && (
          <nav className="flex items-center gap-4 text-sm">
            {result.page > 1 && (
              <Link className="text-primary underline" href={pageLink(result.page - 1)}>
                {t("previous")}
              </Link>
            )}
            <span>{t("page", { page: result.page, pages })}</span>
            {result.page < pages && (
              <Link className="text-primary underline" href={pageLink(result.page + 1)}>
                {t("next")}
              </Link>
            )}
          </nav>
        )}
      </main>
    </>
  );
}
