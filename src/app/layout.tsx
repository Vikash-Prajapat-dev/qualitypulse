import type { Metadata, Viewport } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages, getTranslations } from "next-intl/server";
import { Inter, Noto_Sans_Devanagari } from "next/font/google";

import "./globals.css";
import { RegisterServiceWorker } from "@/components/register-sw";
import { isDemo } from "@/lib/demo";

// Downloaded at build time and served by the app itself.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const devanagari = Noto_Sans_Devanagari({
  subsets: ["devanagari"],
  variable: "--font-devanagari",
  preload: false,
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("app");
  return { title: t("name"), description: t("tagline") };
}

export const viewport: Viewport = { themeColor: "#0f766e" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const demo = await getTranslations("demo");
  // Only the wording that browser-side forms use; the rest is rendered on the server.
  const { report, severity, errors, common, login, indicators } = await getMessages();

  return (
    <html lang={await getLocale()} className={`${inter.variable} ${devanagari.variable}`}>
      <body>
        {isDemo() && (
          <p
            role="note"
            className="bg-amber-200 px-4 py-2 text-center text-sm font-semibold text-slate-900 print:hidden"
          >
            {demo("banner")}
          </p>
        )}
        <RegisterServiceWorker />
        <NextIntlClientProvider
          messages={{ report, severity, errors, common, login, indicators }}
        >{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}
