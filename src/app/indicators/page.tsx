import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";

import { localName } from "@/lib/builtin-names";
import { AppHeader } from "@/components/app-header";
import { Card } from "@/components/ui/card";
import { formatRate, isOffTarget } from "@/lib/indicators";
import { can } from "@/lib/permissions";
import { listCharts } from "@/lib/services/monthly";
import { requirePage } from "@/lib/session";

export default async function RunChartsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const user = await requirePage("indicators.read");
  const offOnly = (await searchParams).view === "off";
  const [locale, t, indicators, all] = await Promise.all([
    getLocale(),
    getTranslations("monthly"),
    getTranslations("indicators"),
    listCharts(),
  ]);
  const list = all
    .map((i) => ({ ...i, off: isOffTarget(i.rate, i.target, i.goodDirection) }))
    .filter((i) => !offOnly || i.off);

  return (
    <>
      <AppHeader user={user} />
      <main className="mx-auto max-w-3xl space-y-4 p-4">
        <h1 className="text-xl font-semibold">{t("chartsTitle")}</h1>
        <p className="text-sm text-muted-foreground">{indicators("note")}</p>
        {can(user.role, "indicators.manage") && (
          <Link
            href="/indicators/entry"
            className="inline-block rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
          >
            {t("enter")}
          </Link>
        )}
        <ul className="space-y-3">
          {list.map((indicator) => (
            <li key={indicator.id}>
              <Link href={`/indicators/${indicator.id}`} className="block">
                <Card className="flex flex-wrap items-center justify-between gap-2 p-4">
                  <span className="font-medium">
                    {localName(indicator.name, locale)}
                    {indicator.department && ` (${localName(indicator.department.name, locale)})`}
                  </span>
                  <span className="text-sm">
                    {indicator.month ? `${indicator.month}: ` : ""}
                    <span className="text-lg font-semibold">
                      {formatRate(indicator.rate) ?? t("noData")}
                    </span>
                    {indicator.off && (
                      <span className="font-semibold text-destructive"> · {t("offTarget")}</span>
                    )}
                  </span>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
        {list.length === 0 && <p>{t("nothing")}</p>}
      </main>
    </>
  );
}
