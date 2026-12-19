import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { AppHeader } from "@/components/app-header";
import { MonthBars } from "@/components/charts";
import { chosenMonth, MonthPicker } from "@/components/month-tools";
import { TrendTables } from "@/components/report-tables";
import { Card } from "@/components/ui/card";
import { currentMonth } from "@/lib/indicators";
import { can } from "@/lib/permissions";
import { getActionStats, getIncidentTrends } from "@/lib/services/reports";
import { requirePage } from "@/lib/session";

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const user = await requirePage("reports.read");
  const asked = (await searchParams).month;
  const month = chosenMonth(asked, currentMonth());
  const [t, trends, stats] = await Promise.all([
    getTranslations("reports"),
    getIncidentTrends(month),
    getActionStats(month),
  ]);
  const percent = (part: number) =>
    stats.actionsDue ? `${Math.round((part / stats.actionsDue) * 100)}%` : t("noData");
  const link = "rounded-md border border-input px-4 py-2 text-sm font-medium";

  return (
    <>
      <AppHeader user={user} />
      <main className="mx-auto max-w-3xl space-y-4 p-4">
        <h1 className="text-xl font-semibold">{t("title")}</h1>
        <MonthPicker month={month} />
        <div className="flex flex-wrap gap-3">
          {/* With no month picked, the pack opens on the last finished month. */}
          <Link href={asked ? `/reports/pack?month=${month}` : "/reports/pack"} className={link}>
            {t("pack")}
          </Link>
          {can(user.role, "incidents.export") && (
            <a href="/api/export/incidents.csv" className={link} download>
              {t("csv")}
            </a>
          )}
        </div>

        <Card className="space-y-2 p-4">
          <h2 className="font-semibold">{t("perMonth")}</h2>
          <MonthBars
            points={trends.months.map((m, i) => ({ month: m, count: trends.total[i]! }))}
            label={t("incidents")}
          />
        </Card>

        <Card className="p-4">
          <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-sm">
            <dt>{t("closed")}</dt>
            <dd className="text-right">{stats.closedCount}</dd>
            <dt>{t("daysToClose")}</dt>
            <dd className="text-right">{stats.averageDaysToClose ?? t("noData")}</dd>
            <dt>{t("actionsDue")}</dt>
            <dd className="text-right">{stats.actionsDue}</dd>
            <dt>{t("completion")}</dt>
            <dd className="text-right">{percent(stats.actionsDone)}</dd>
            <dt>{t("onTime")}</dt>
            <dd className="text-right">{percent(stats.actionsOnTime)}</dd>
          </dl>
          <p className="mt-2 text-sm text-muted-foreground">
            {t("period", { from: stats.months[0]!, to: month })}
          </p>
        </Card>

        <TrendTables trends={trends} />
      </main>
    </>
  );
}
