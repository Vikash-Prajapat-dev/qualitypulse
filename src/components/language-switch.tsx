import { getLocale, getTranslations } from "next-intl/server";

import { setLocale } from "@/app/actions/locale";
import { Button } from "@/components/ui/button";

export async function LanguageSwitch() {
  const [t, locale] = await Promise.all([getTranslations("common"), getLocale()]);

  return (
    <form action={setLocale}>
      <input type="hidden" name="locale" value={locale === "en" ? "hi" : "en"} />
      <Button type="submit" variant="outline" size="sm">
        {t("switchLanguage")}
      </Button>
    </form>
  );
}
