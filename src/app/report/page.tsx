import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { LanguageSwitch } from "@/components/language-switch";
import { db } from "@/lib/db";
import { isDemo } from "@/lib/demo";
import { getCurrentUser } from "@/lib/session";

import { ReportForm } from "./report-form";

// Public: this is the page the ward QR poster opens.
export const dynamic = "force-dynamic";

export default async function ReportPage() {
  const [t, app, user, departments, types] = await Promise.all([
    getTranslations("report"),
    getTranslations("app"),
    getCurrentUser(),
    db.department.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
    db.incidentType.findMany({
      where: { active: true },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <main className="mx-auto max-w-lg space-y-4 p-4">
      <div className="flex items-center justify-between gap-2">
        <Link href="/" className="text-lg font-semibold text-primary">
          {app("name")}
        </Link>
        <LanguageSwitch />
      </div>
      <h1 className="text-xl font-semibold">{t("title")}</h1>
      <p className="text-sm text-muted-foreground">{t("intro")}</p>
      {departments.length === 0 || types.length === 0 ? (
        <p role="alert">{t("notReady")}</p>
      ) : (
        <ReportForm
          departments={departments}
          types={types}
          signedInName={user?.name ?? null}
          allowPhoto={!isDemo()}
        />
      )}
    </main>
  );
}
