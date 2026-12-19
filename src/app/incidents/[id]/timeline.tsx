import { getLocale, getTranslations } from "next-intl/server";

import { Card } from "@/components/ui/card";
import { formatDateTime } from "@/lib/dates";
import type { TimelineEvent } from "@/lib/services/capa";

export async function Timeline({ events }: { events: TimelineEvent[] }) {
  const [t, status, locale] = await Promise.all([
    getTranslations("timeline"),
    getTranslations("status"),
    getLocale(),
  ]);

  // Other kinds are log names such as "action.create".
  const describe = (event: TimelineEvent) =>
    event.kind === "status"
      ? t("status", { from: status(event.from!), to: status(event.to!) })
      : t(event.kind.replace(".", "_"));

  return (
    <Card className="space-y-3">
      <h2 className="font-semibold">{t("title")}</h2>
      <ol className="space-y-2 border-l pl-4 text-sm">
        {events.map((event, i) => (
          <li key={i}>
            <p>
              {describe(event)}
              {event.text && <span className="text-muted-foreground">: {event.text}</span>}
            </p>
            <p className="text-muted-foreground">
              {formatDateTime(event.at, locale)}
              {event.actor && ` · ${event.actor}`}
            </p>
          </li>
        ))}
      </ol>
    </Card>
  );
}
