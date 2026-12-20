import { getLocale, getTranslations } from "next-intl/server";

import { localName } from "@/lib/builtin-names";
import { AppHeader } from "@/components/app-header";
import { chosenMonth, MonthPicker } from "@/components/month-tools";
import { Scorecard, TrendTables } from "@/components/report-tables";
import { Card } from "@/components/ui/card";
import { daysOverdue } from "@/lib/actions";
import { dateOnly, formatDateTime, todayInIndia } from "@/lib/dates";
import { addMonths, currentMonth } from "@/lib/indicators";
import { actionBoard } from "@/lib/services/capa";
import { listIncidents } from "@/lib/services/incidents";
import { getActionStats, getIncidentTrends, getScorecard } from "@/lib/services/reports";
import { requirePage } from "@/lib/session";

// The monthly quality meeting pack, laid out for printing from the browser.
export default async function MeetingPackPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const user = await requirePage("reports.read");
  // A meeting reviews the month that has just ended.
  const month = chosenMonth((await searchParams).month, addMonths(currentMonth(), -1));
  const [t, locale, trends, stats, card, board, sentinel] = await Promise.all([
    getTranslations("reports"),
    getLocale(),
    getIncidentTrends(month, 3),
    getActionStats(month, 1),
    getScorecard(month),
    actionBoard(user),
    listIncidents(user, { severity: "SENTINEL", status: "OPEN" }),
  ]);
  const today = todayInIndia();

  return (
    <>
      <AppHeader user={user} />
      <main className="mx-auto max-w-3xl space-y-4 p-4">
        <h1 className="text-xl font-semibold">{t("packTitle", { month })}</h1>
        <p className="text-sm text-muted-foreground">{t("printHelp", { date: today })}</p>
        <MonthPicker month={month} />

        <Card className="p-4">
          <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-sm">
            <dt>{t("incidents")}</dt>
            <dd className="text-right">{trends.total.at(-1)}</dd>
            <dt>{t("closed")}</dt>
            <dd className="text-right">{stats.closedCount}</dd>
            <dt>{t("daysToClose")}</dt>
            <dd className="text-right">{stats.averageDaysToClose ?? t("noData")}</dd>
            <dt>{t("actionsDue")}</dt>
            <dd className="text-right">
              {t("doneOf", { done: stats.actionsDone, due: stats.actionsDue })}
            </dd>
          </dl>
        </Card>

        <Card className="space-y-2 p-4">
          <h2 className="font-semibold">{t("sentinel")}</h2>
          {sentinel.incidents.length === 0 && <p className="text-sm">{t("none")}</p>}
          <ul className="space-y-2 text-sm">
            {sentinel.incidents.map((incident) => (
              <li key={incident.id}>
                #{incident.number} · {localName(incident.department.name, locale)} ·{" "}
                {formatDateTime(incident.occurredAt, locale)}
                <span className="block">{incident.description}</span>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="space-y-2 p-4">
          <h2 className="font-semibold">{t("overdueActions")}</h2>
          {board.overdue.length === 0 && <p className="text-sm">{t("none")}</p>}
          <ul className="space-y-2 text-sm">
            {board.overdue.map((action) => (
              <li key={action.id}>
                {action.text}
                <span className="block text-muted-foreground">
                  #{action.incident.number} · {action.owner.name} · {dateOnly(action.dueDate)} ·{" "}
                  {t("daysLate", { count: daysOverdue(action, today) })}
                </span>
              </li>
            ))}
          </ul>
        </Card>

        <Scorecard card={card} />
        <TrendTables trends={trends} />
      </main>
    </>
  );
}
