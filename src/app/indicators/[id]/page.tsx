import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";

import { localName } from "@/lib/builtin-names";
import { AppHeader } from "@/components/app-header";
import { RunChart } from "@/components/charts";
import { Card } from "@/components/ui/card";
import { formatRate } from "@/lib/indicators";
import { getChart } from "@/lib/services/monthly";
import { requirePage } from "@/lib/session";

export default async function RunChartPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePage("indicators.read");
  const { id } = await params;
  const { indicator, points, limits } = await getChart(id).catch((error) => {
    if (error?.code === "P2025") notFound();
    throw error;
  });
  const [locale, t, indicators] = await Promise.all([
    getLocale(),
    getTranslations("monthly"),
    getTranslations("indicators"),
  ]);
  const cell = "border-b p-2 text-right tabular-nums";

  return (
    <>
      <AppHeader user={user} />
      <main className="mx-auto max-w-3xl space-y-4 p-4">
        <h1 className="text-xl font-semibold">{localName(indicator.name, locale)}</h1>
        <p className="text-sm">
          {localName(indicator.numeratorLabel, locale)} /{" "}
          {localName(indicator.denominatorLabel, locale)} × {indicator.scale}
          {" · "}
          {indicator.goodDirection === "LOW" ? t("lowerIsBetter") : t("higherIsBetter")}
          {indicator.department && ` · ${localName(indicator.department.name, locale)}`}
        </p>
        <p className="text-sm text-muted-foreground">{indicators("note")}</p>

        {points.length === 0 ? (
          <p>{t("noData")}</p>
        ) : (
          <>
            <Card className="space-y-2 p-4">
              <RunChart
                points={points.map(({ month, rate }) => ({ month, rate }))}
                guides={limits}
                target={indicator.target}
                labels={{
                  rate: t("rate"),
                  mean: t("mean"),
                  upper: t("upper"),
                  lower: t("lower"),
                  target: t("targetLine"),
                }}
              />
              <p className="text-sm text-muted-foreground">
                {limits ? t("limitsGuide") : t("limitsNeed")}
              </p>
            </Card>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr>
                    <th className="border-b p-2 text-left font-medium">{t("month")}</th>
                    <th className={`${cell} font-medium`}>{localName(indicator.numeratorLabel, locale)}</th>
                    <th className={`${cell} font-medium`}>{localName(indicator.denominatorLabel, locale)}</th>
                    <th className={`${cell} font-medium`}>{t("rate")}</th>
                  </tr>
                </thead>
                <tbody>
                  {[...points].reverse().map((point) => (
                    <tr key={point.month}>
                      <th scope="row" className="border-b p-2 text-left font-normal">
                        <span className="whitespace-nowrap">{point.month}</span>
                        {point.note && (
                          <span className="block text-muted-foreground">{point.note}</span>
                        )}
                      </th>
                      <td className={cell}>{point.numerator ?? "–"}</td>
                      <td className={cell}>{point.denominator ?? "–"}</td>
                      <td className={cell}>{formatRate(point.rate) ?? t("noData")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </main>
    </>
  );
}
