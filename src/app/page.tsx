import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { LanguageSwitch } from "@/components/language-switch";
import { isDemo } from "@/lib/demo";

const STUDY = "https://www.frontiersin.org/articles/10.3389/frhs.2025.1654514/full";

const button = "rounded-md px-5 py-3 text-base font-semibold";
const primary = `${button} bg-primary text-primary-foreground`;
const outline = `${button} border-2 border-primary text-primary`;
const section = "mx-auto max-w-5xl space-y-4 px-4 py-10";
const heading = "text-2xl font-bold";
const box = "rounded-xl border bg-card p-4";

export default async function LandingPage() {
  const [app, t] = await Promise.all([getTranslations("app"), getTranslations("landing")]);
  const repo = process.env.REPO_URL || "https://github.com/Vikash-Prajapat-dev/qualitypulse";
  // On the demo itself the button signs in here; elsewhere it needs the demo's address.
  const demoHref = isDemo() ? "/login" : process.env.DEMO_URL || null;
  const list = (prefix: string, count: number) =>
    Array.from({ length: count }, (_, i) => `${prefix}${i + 1}`);

  return (
    <>
      <header className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 p-4">
        <span className="text-lg font-bold text-primary">{app("name")}</span>
        <div className="flex flex-wrap items-center gap-3 text-sm font-medium">
          <Link href="/report" className="py-2 text-primary underline">
            {t("report")}
          </Link>
          <Link href="/login" className="py-2 text-primary underline">
            {t("signIn")}
          </Link>
          <LanguageSwitch />
        </div>
      </header>

      <main>
        <div className="mx-auto grid max-w-5xl items-center gap-8 px-4 py-8 md:grid-cols-2">
          <div className="space-y-4">
            <h1 className="text-4xl font-bold leading-tight text-primary">{t("hero")}</h1>
            <p className="text-lg">{t("sub")}</p>
            <div className="flex flex-wrap gap-3">
              {demoHref && (
                <a href={demoHref} className={primary}>
                  {t("tryDemo")}
                </a>
              )}
              <a href="#install" className={demoHref ? outline : primary}>
                {t("install")}
              </a>
            </div>
          </div>

          {/* Pictures of the two main screens, drawn in HTML so there is nothing to download. */}
          <div role="img" aria-label={t("pictureAlt")} className="flex items-end justify-center gap-3">
            <div className="w-44 shrink-0 space-y-2 rounded-3xl border-4 border-slate-800 bg-white p-3 text-xs">
              <p className="font-bold text-primary">{t("mockReport")}</p>
              <p>{t("mockWhat")}</p>
              <div className="h-12 rounded-md border border-input p-1 text-muted-foreground">
                {t("mockStory")}
              </div>
              <div className="grid grid-cols-2 gap-1">
                <span className="rounded border border-primary bg-accent p-1">{t("mockFall")}</span>
                <span className="rounded border border-input p-1">{t("mockMedication")}</span>
              </div>
              <p className="flex items-center gap-1">
                <span className="inline-block size-3 rounded-sm bg-primary" />
                {t("mockAnonymous")}
              </p>
              <p className="rounded-md bg-primary p-1 text-center font-semibold text-white">
                {t("mockSend")}
              </p>
            </div>
            <div className="min-w-0 flex-1 space-y-2 rounded-xl border bg-muted p-3 text-xs">
              <p className="font-bold">{t("mockBoard")}</p>
              {list("mockAction", 3).map((key, i) => (
                <div key={key} className="rounded-md border bg-white p-2">
                  <p className="font-medium">{t(key)}</p>
                  <p className={i === 0 ? "font-semibold text-destructive" : "text-primary"}>
                    {t(`mockState${i + 1}`)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="bg-muted">
          <section className={section}>
            <h2 className={heading}>{t("problemTitle")}</h2>
            <p>{t("problem")}</p>
            <p>{t("problemLimits")}</p>
            <p>
              <a href={STUDY} className="font-medium text-primary underline" rel="noreferrer">
                {t("source")}
              </a>
            </p>
          </section>
        </div>

        <section className={section}>
          <h2 className={heading}>{t("howTitle")}</h2>
          <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {list("how", 4).map((key, i) => (
              <li key={key} className={box}>
                <p className="text-2xl font-bold text-primary">{i + 1}</p>
                <h3 className="font-semibold">{t(`${key}Title`)}</h3>
                <p className="text-sm">{t(key)}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className={section}>
          <h2 className={heading}>{t("featuresTitle")}</h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {list("feature", 7).map((key) => (
              <li key={key} className={box}>
                <h3 className="font-semibold text-primary">{t(`${key}Title`)}</h3>
                <p className="text-sm">{t(key)}</p>
              </li>
            ))}
          </ul>
        </section>

        <div className="bg-muted">
          <section className={section}>
            <h2 className={heading}>{t("whomTitle")}</h2>
            <ul className="list-disc pl-5">
              {list("whom", 4).map((key) => (
                <li key={key}>{t(key)}</li>
              ))}
            </ul>
          </section>
        </div>

        <section className={section}>
          <h2 className={heading}>{t("privacyTitle")}</h2>
          <p className="text-xl font-semibold text-primary">{t("privacyLine")}</p>
          <p>{t("privacy")}</p>
        </section>

        <section id="install" className={section}>
          <h2 className={heading}>{t("installTitle")}</h2>
          <p>{t("installNeeds")}</p>
          <pre
            tabIndex={0}
            className="overflow-x-auto rounded-lg bg-slate-900 p-4 text-sm text-slate-100"
          >
            <code>{`git clone ${repo}.git && cd qualitypulse
cp .env.example .env    # ${t("installEdit")}
docker compose up -d`}</code>
          </pre>
          <p>{t("installSeed")}</p>
          <pre
            tabIndex={0}
            className="overflow-x-auto rounded-lg bg-slate-900 p-4 text-sm text-slate-100"
          >
            <code>docker compose exec app npx prisma db seed</code>
          </pre>
          <p>
            <a
              href={`${repo}/blob/main/ADMIN_GUIDE.md`}
              className="font-medium text-primary underline"
            >
              {t("guide")}
            </a>
          </p>
        </section>

        <section className={section}>
          <h2 className={heading}>{t("faqTitle")}</h2>
          {list("q", 4).map((key, i) => (
            <details key={key} className={box}>
              <summary className="cursor-pointer font-semibold">{t(key)}</summary>
              <p className="mt-2">{t(`a${i + 1}`)}</p>
            </details>
          ))}
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex max-w-5xl flex-wrap gap-4 px-4 py-6 text-sm">
          <a href={repo} className="text-primary underline">
            GitHub
          </a>
          <a href={`${repo}/blob/main/LICENSE`} className="text-primary underline">
            {t("licence")}
          </a>
          <a href={`${repo}/issues`} className="text-primary underline">
            {t("contact")}
          </a>
        </div>
      </footer>
    </>
  );
}
