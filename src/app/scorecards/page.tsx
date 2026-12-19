import { getTranslations } from "next-intl/server";

import { AppHeader } from "@/components/app-header";
import { chosenMonth, MonthPicker } from "@/components/month-tools";
import { Scorecard } from "@/components/report-tables";
import { addMonths, currentMonth } from "@/lib/indicators";
import { getScorecard } from "@/lib/services/reports";
import { requirePage } from "@/lib/session";

export default async function ScorecardsPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const user = await requirePage("reports.read");
  const month = chosenMonth((await searchParams).month, addMonths(currentMonth(), -1));
  const [t, card] = await Promise.all([getTranslations("scorecard"), getScorecard(month)]);

  return (
    <>
      <AppHeader user={user} />
      <main className="mx-auto max-w-3xl space-y-4 p-4">
        <h1 className="text-xl font-semibold">{t("title", { month })}</h1>
        <MonthPicker month={month} />
        <Scorecard card={card} />
      </main>
    </>
  );
}
