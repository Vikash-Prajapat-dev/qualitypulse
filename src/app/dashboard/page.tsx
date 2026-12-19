import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { AppHeader } from "@/components/app-header";
import { Card } from "@/components/ui/card";
import { isOffTarget } from "@/lib/indicators";
import { can } from "@/lib/permissions";
import { listIncidents } from "@/lib/services/incidents";
import { listCharts } from "@/lib/services/monthly";
import { requireUser } from "@/lib/session";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ denied?: string }>;
}) {
  const user = await requireUser();
  const t = await getTranslations("dashboard");
  const { denied } = await searchParams;

  const views: { key: string; query: Record<string, string> }[] = [
    { key: "new", query: { status: "NEW" } },
    { key: "open", query: { status: "OPEN" } },
    { key: "overdue", query: { status: "OPEN", overdue: "1" } },
    { key: "sentinel", query: { status: "OPEN", severity: "SENTINEL" } },
  ];
  const counts = can(user.role, "incidents.read")
    ? await Promise.all(
        views.map(async (view) => ({
          ...view,
          total: (await listIncidents(user, view.query)).total,
        })),
      )
    : [];
  const offTarget = can(user.role, "indicators.read")
    ? (await listCharts()).filter((i) => isOffTarget(i.rate, i.target, i.goodDirection)).length
    : null;

  return (
    <>
      <AppHeader user={user} />
      <main className="mx-auto max-w-3xl space-y-4 p-4">
        <h1 className="text-xl font-semibold">{t("title")}</h1>
        {denied && (
          <p role="alert" className="text-sm text-destructive">
            {t("denied")}
          </p>
        )}
        {counts.length === 0 && (
          <Card>
            <p>{t("noIncidents")}</p>
          </Card>
        )}
        <div className="grid grid-cols-2 gap-3">
          {counts.map((view) => (
            <Link key={view.key} href={`/incidents?${new URLSearchParams(view.query)}`}>
              <Card
                className={
                  view.key === "sentinel" && view.total > 0 ? "border-2 border-red-700 p-4" : "p-4"
                }
              >
                <p className="text-3xl font-semibold">{view.total}</p>
                <p className="text-sm">{t(view.key)}</p>
              </Card>
            </Link>
          ))}
          {offTarget !== null && (
            <Link href="/indicators?view=off">
              <Card className="p-4">
                <p className="text-3xl font-semibold">{offTarget}</p>
                <p className="text-sm">{t("offTarget")}</p>
              </Card>
            </Link>
          )}
        </div>
      </main>
    </>
  );
}
