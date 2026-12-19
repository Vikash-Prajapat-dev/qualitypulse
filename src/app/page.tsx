import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { LanguageSwitch } from "@/components/language-switch";
import { Card } from "@/components/ui/card";

// Placeholder until the landing page is built in Phase 6.
export default async function HomePage() {
  const [app, t] = await Promise.all([getTranslations("app"), getTranslations("home")]);

  return (
    <main className="mx-auto flex min-h-dvh max-w-lg items-center p-4">
      <Card className="w-full space-y-4">
        <h1 className="text-2xl font-semibold text-primary">{app("name")}</h1>
        <p>{app("tagline")}</p>
        <p className="text-sm text-muted-foreground">{t("status")}</p>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
            href="/report"
          >
            {t("report")}
          </Link>
          <Link
            className="rounded-md border border-input px-4 py-2 text-sm font-medium"
            href="/login"
          >
            {t("signIn")}
          </Link>
          <LanguageSwitch />
          <a className="text-sm font-medium text-primary underline" href="/api/health">
            {t("health")}
          </a>
        </div>
      </Card>
    </main>
  );
}
