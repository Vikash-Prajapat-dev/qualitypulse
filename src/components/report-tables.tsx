import { getLocale, getTranslations } from "next-intl/server";

import { localName } from "@/lib/builtin-names";
import { Card } from "@/components/ui/card";
import { formatRate } from "@/lib/indicators";
import type { getIncidentTrends, getScorecard } from "@/lib/services/reports";

// Tight sides, so six months and the row name fit across a phone.
const cell = "border-b px-1 py-2 text-right tabular-nums";
const head = "border-b py-2 pr-1 text-left font-medium";

// Counts by type, department or severity, one column per month.
export async function TrendTables({
  trends,
}: {
  trends: Awaited<ReturnType<typeof getIncidentTrends>>;
}) {
  const [locale, t, severity] = await Promise.all([
    getLocale(),
    getTranslations("reports"),
    getTranslations("severity"),
  ]);
  // Short month names; the full period is shown with the totals.
  const short = new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" });
  const groups = [
    { key: "byType", rows: trends.type },
    { key: "byDepartment", rows: trends.department },
    {
      key: "bySeverity",
      rows: trends.severity.map((r) => ({ ...r, name: severity(`${r.name}.name`) })),
    },
  ];

  return groups.map((group) => (
    <Card key={group.key} className="space-y-2 p-4">
      <h2 className="font-semibold">{t(group.key)}</h2>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr>
              <th className={head} />
              {trends.months.map((month) => (
                <th key={month} className={`${cell} font-medium`}>
                  {short.format(new Date(`${month}-01`))}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {group.rows.map((row) => (
              <tr key={row.name}>
                <th scope="row" className={head}>
                  {localName(row.name, locale)}
                </th>
                {row.counts.map((count, i) => (
                  <td key={trends.months[i]} className={cell}>
                    {count}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {group.rows.length === 0 && <p className="text-sm">{t("noIncidents")}</p>}
    </Card>
  ));
}

type Score = Awaited<ReturnType<typeof getScorecard>>["hospital"][number];

export async function Scorecard({ card }: { card: Awaited<ReturnType<typeof getScorecard>> }) {
  const [t, locale] = await Promise.all([getTranslations("scorecard"), getLocale()]);

  const indicators = (list: Score[]) =>
    list.length > 0 && (
      <ul className="space-y-1 text-sm">
        {list.map((indicator) => (
          <li key={indicator.id} className="flex flex-wrap justify-between gap-x-3 border-t pt-1">
            <span>{localName(indicator.name, locale)}</span>
            <span>
              <span className="font-semibold">{formatRate(indicator.rate) ?? t("noData")}</span>
              {indicator.target !== null && ` · ${t("target", { value: indicator.target })}`}
              {/* Words, not only colour. */}
              {indicator.offTarget === true && (
                <span className="font-semibold text-destructive"> · {t("offTarget")}</span>
              )}
              {indicator.offTarget === false && ` · ${t("onTarget")}`}
            </span>
          </li>
        ))}
      </ul>
    );

  return (
    <>
      <Card className="space-y-2 p-4">
        <h2 className="font-semibold">{t("hospital")}</h2>
        {indicators(card.hospital) || <p className="text-sm">{t("noData")}</p>}
      </Card>
      {card.departments.map((department) => (
        <Card key={department.id} className="break-inside-avoid space-y-2 p-4">
          <h2 className="font-semibold">{localName(department.name, locale)}</h2>
          <dl className="grid grid-cols-[1fr_auto] gap-x-3 text-sm">
            <dt>{t("incidents")}</dt>
            <dd className="text-right">{department.incidents}</dd>
            <dt>{t("per1000")}</dt>
            <dd className="text-right">{formatRate(department.per1000) ?? t("noPatientDays")}</dd>
            <dt>{t("overdue")}</dt>
            <dd className="text-right">{department.overdueActions}</dd>
          </dl>
          {indicators(department.indicators)}
        </Card>
      ))}
    </>
  );
}
