import { getLocale, getTranslations } from "next-intl/server";

import { setLocale } from "@/app/actions/locale";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

// Placeholder until the landing page is built in Phase 6.
export default async function HomePage() {
  const [app, t, locale] = await Promise.all([
    getTranslations("app"),
    getTranslations("home"),
    getLocale(),
  ]);

  return (
    <main className="mx-auto flex min-h-dvh max-w-lg items-center p-4">
      <Card className="w-full space-y-4">
        <h1 className="text-2xl font-semibold text-primary">{app("name")}</h1>
        <p>{app("tagline")}</p>
        <p className="text-sm text-muted-foreground">{t("status")}</p>
        <div className="flex flex-wrap items-center gap-3">
          <form action={setLocale}>
            <input type="hidden" name="locale" value={locale === "en" ? "hi" : "en"} />
            <Button type="submit" variant="outline">
              {t("switchLanguage")}
            </Button>
          </form>
          <a className="text-sm font-medium text-primary underline" href="/api/health">
            {t("health")}
          </a>
        </div>
      </Card>
    </main>
  );
}
