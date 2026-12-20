import { headers } from "next/headers";
import { getTranslations } from "next-intl/server";
import QRCode from "qrcode";

import en from "../../../messages/en.json";
import hi from "../../../messages/hi.json";
import { AppHeader } from "@/components/app-header";
import { PrintButton } from "@/components/print-button";
import { requirePage } from "@/lib/session";

// APP_URL is the address phones can reach; without it, the address used to open this page.
async function reportUrl() {
  const request = await headers();
  const base = process.env.APP_URL || `https://${request.get("host")}`;
  return new URL("/report", base);
}

export default async function PosterPage() {
  const user = await requirePage("poster.print");
  const [t, url] = await Promise.all([getTranslations("poster"), reportUrl()]);
  // Built from our own address, so the markup is safe to insert.
  const qr = await QRCode.toString(url.href, { type: "svg", margin: 0 });
  const localOnly = ["localhost", "127.0.0.1"].includes(url.hostname);

  return (
    <>
      <AppHeader user={user} />
      <main className="mx-auto max-w-2xl space-y-4 p-4">
        <div className="space-y-2 print:hidden">
          <PrintButton label={t("print")} />
          {localOnly && (
            <p role="alert" className="text-sm font-semibold text-destructive">
              {t("localWarning", { url: url.href })}
            </p>
          )}
        </div>

        {/* Both languages on one sheet: the ward has readers of each. */}
        <section className="space-y-5 rounded-xl border-4 border-primary p-6 text-center print:break-inside-avoid">
          <div>
            <h1 className="text-3xl font-bold text-primary">{en.poster.heading}</h1>
            <p lang="hi" className="text-2xl font-bold text-primary">
              {hi.poster.heading}
            </p>
          </div>
          <div
            role="img"
            aria-label={url.href}
            className="mx-auto w-64 max-w-full [&>svg]:h-auto [&>svg]:w-full"
            dangerouslySetInnerHTML={{ __html: qr }}
          />
          <p className="break-all font-mono text-sm">{url.href}</p>
          <div className="space-y-1">
            <p className="text-lg font-semibold">{en.poster.scan}</p>
            <p lang="hi" className="text-lg font-semibold">
              {hi.poster.scan}
            </p>
          </div>
          <div className="space-y-1 border-t pt-4">
            <p>{en.poster.anonymous}</p>
            <p lang="hi">{hi.poster.anonymous}</p>
          </div>
        </section>
      </main>
    </>
  );
}
