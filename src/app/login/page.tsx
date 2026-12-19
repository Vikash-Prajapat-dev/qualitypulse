import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { LanguageSwitch } from "@/components/language-switch";
import { LoginForm } from "@/components/login-form";
import { Card } from "@/components/ui/card";
import { getCurrentUser } from "@/lib/session";

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/dashboard");
  const [app, t] = await Promise.all([getTranslations("app"), getTranslations("login")]);

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm items-center p-4">
      <Card className="w-full space-y-4">
        <div className="flex items-center justify-between gap-3">
          <span className="font-semibold text-primary">{app("name")}</span>
          <LanguageSwitch />
        </div>
        <h1 className="text-xl font-semibold">{t("title")}</h1>
        <LoginForm />
      </Card>
    </main>
  );
}
