import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";

import { AppHeader } from "@/components/app-header";
import { Card } from "@/components/ui/card";
import { formatDateTime } from "@/lib/dates";
import { can } from "@/lib/permissions";
import { listAuditLog } from "@/lib/services/reports";
import { requirePage } from "@/lib/session";

export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const user = await requirePage("audit.read");
  const [t, locale, log] = await Promise.all([
    getTranslations("audit"),
    getLocale(),
    listAuditLog((await searchParams).page),
  ]);
  const link = "text-primary underline";

  return (
    <>
      <AppHeader user={user} />
      <main className="mx-auto max-w-3xl space-y-4 p-4">
        <h1 className="text-xl font-semibold">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">{t("help")}</p>
        {can(user.role, "incidents.export") && (
          <a href="/api/export/incidents.csv" className={`${link} text-sm`} download>
            {t("csv")}
          </a>
        )}
        <ul className="space-y-2">
          {log.entries.map((entry) => (
            <li key={entry.id}>
              <Card className="space-y-1 p-3 text-sm">
                <p>
                  <span className="font-semibold">
                    {t.has(`actions.${entry.action.replace(".", "_")}`)
                      ? t(`actions.${entry.action.replace(".", "_")}`)
                      : entry.action}
                  </span>{" "}
                  · {t.has(`entities.${entry.entity}`) ? t(`entities.${entry.entity}`) : entry.entity}
                </p>
                <p className="text-muted-foreground">
                  {formatDateTime(entry.at, locale)} · {entry.actor ?? t("noActor")}
                </p>
                {entry.meta && JSON.stringify(entry.meta) !== "{}" && (
                  <p className="break-all font-mono text-xs">{JSON.stringify(entry.meta)}</p>
                )}
              </Card>
            </li>
          ))}
        </ul>
        <nav className="flex items-center gap-4 text-sm">
          {log.page > 1 && (
            <Link className={link} href={`/admin/audit?page=${log.page - 1}`}>
              {t("newer")}
            </Link>
          )}
          <span>{t("page", { page: log.page, pages: log.pages })}</span>
          {log.page < log.pages && (
            <Link className={link} href={`/admin/audit?page=${log.page + 1}`}>
              {t("older")}
            </Link>
          )}
        </nav>
      </main>
    </>
  );
}
