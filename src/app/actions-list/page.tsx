import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";

import { updateActionAction } from "@/app/actions/capa";
import { localName } from "@/lib/builtin-names";
import { ActionForm } from "@/components/action-form";
import { AppHeader } from "@/components/app-header";
import { Card } from "@/components/ui/card";
import { daysOverdue } from "@/lib/actions";
import { dateOnly, todayInIndia } from "@/lib/dates";
import { actionBoard } from "@/lib/services/capa";
import { requirePage } from "@/lib/session";

type Board = Awaited<ReturnType<typeof actionBoard>>;
type Item = Board["overdue"][number];

export default async function ActionsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const user = await requirePage("incidents.read");
  const reminders = (await searchParams).view === "reminders";
  const [t, locale, board] = await Promise.all([
    getTranslations("capa"),
    getLocale(),
    actionBoard(user),
  ]);
  const today = todayInIndia();

  const row = (action: Item, showOwner: boolean) => (
    <li key={action.id} className="space-y-1 rounded-md border p-3 text-sm">
      <p className="font-medium">{action.text}</p>
      <p className="text-muted-foreground">
        {action.canOpen ? (
          <Link className="text-primary underline" href={`/incidents/${action.incident.id}`}>
            {t("incident", { number: action.incident.number })}
          </Link>
        ) : (
          t("incident", { number: action.incident.number })
        )}
        {" · "}
        {localName(action.incident.department.name, locale)}
        {showOwner && ` · ${action.owner.name}`}
        {" · "}
        {t("due", { date: dateOnly(action.dueDate) })}
      </p>
      {daysOverdue(action, today) > 0 && (
        <p className="font-semibold text-destructive">
          {t("daysOverdue", { count: daysOverdue(action, today) })}
        </p>
      )}
      {action.canMarkDone && (
        <ActionForm action={updateActionAction} submitLabel={t("markDone")} variant="outline">
          <input type="hidden" name="id" value={action.incident.id} />
          <input type="hidden" name="actionId" value={action.id} />
          <input type="hidden" name="status" value="DONE" />
        </ActionForm>
      )}
    </li>
  );

  const section = (key: string, items: Item[]) => (
    <Card key={key} className="space-y-3">
      <h2 className="font-semibold">
        {t(key)} ({items.length})
      </h2>
      {items.length === 0 ? (
        <p className="text-sm">{t("nothing")}</p>
      ) : (
        <ul className="space-y-2">{items.map((item) => row(item, true))}</ul>
      )}
    </Card>
  );

  // The weekly reminder list: who needs chasing, and about what.
  const due = [...board.overdue, ...board.dueThisWeek];
  const owners = [...new Map(due.map((a) => [a.owner.id, a.owner.name]))].sort((a, b) =>
    a[1].localeCompare(b[1]),
  );

  return (
    <>
      <AppHeader user={user} />
      <main className="mx-auto max-w-3xl space-y-4 p-4">
        <h1 className="text-xl font-semibold">{reminders ? t("reminders") : t("board")}</h1>
        <nav className="flex flex-wrap gap-4 text-sm font-medium text-primary underline print:hidden">
          <Link href="/actions-list">{t("board")}</Link>
          <Link href="/actions-list?view=reminders">{t("reminders")}</Link>
        </nav>

        {reminders ? (
          <>
            <p className="text-sm text-muted-foreground">{t("remindersHelp", { date: today })}</p>
            {owners.length === 0 && <p>{t("nothing")}</p>}
            {owners.map(([id, name]) => (
              <Card key={id} className="space-y-3">
                <h2 className="font-semibold">{name}</h2>
                <ul className="space-y-2">
                  {due.filter((a) => a.owner.id === id).map((a) => row(a, false))}
                </ul>
              </Card>
            ))}
          </>
        ) : (
          <>
            {section("overdue", board.overdue)}
            {section("dueThisWeek", board.dueThisWeek)}
            {section("awaitingCheck", board.awaitingCheck)}
            {section("later", board.later)}
          </>
        )}
      </main>
    </>
  );
}
