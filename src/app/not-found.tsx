import Link from "next/link";
import { getTranslations } from "next-intl/server";

export default async function NotFound() {
  const t = await getTranslations("notFound");

  return (
    <main className="mx-auto max-w-lg space-y-3 p-4">
      <h1 className="text-xl font-semibold">{t("title")}</h1>
      <Link href="/" className="text-primary underline">
        {t("home")}
      </Link>
    </main>
  );
}
