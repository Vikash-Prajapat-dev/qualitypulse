import { getTranslations } from "next-intl/server";

import { AppHeader } from "@/components/app-header";
import { Card } from "@/components/ui/card";
import { requireUser } from "@/lib/session";

// Incident counts, sentinel events and overdue actions arrive with Phases 3 to 5.
export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ denied?: string }>;
}) {
  const user = await requireUser();
  const t = await getTranslations("dashboard");
  const { denied } = await searchParams;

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
        <Card>
          <p>{t("empty")}</p>
        </Card>
      </main>
    </>
  );
}
