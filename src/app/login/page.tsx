import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { LanguageSwitch } from "@/components/language-switch";
import { LoginForm } from "@/components/login-form";
import { Card } from "@/components/ui/card";
import { DEMO_LOGINS, DEMO_PASSWORD, isDemo } from "@/lib/demo";
import { getCurrentUser } from "@/lib/session";

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/dashboard");
  const [app, t, demo, roles] = await Promise.all([
    getTranslations("app"),
    getTranslations("login"),
    getTranslations("demo"),
    getTranslations("roles"),
  ]);

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm items-center p-4">
      <Card className="w-full space-y-4">
        <div className="flex items-center justify-between gap-3">
          <span className="font-semibold text-primary">{app("name")}</span>
          <LanguageSwitch />
        </div>
        <h1 className="text-xl font-semibold">{t("title")}</h1>
        <LoginForm />
        {isDemo() && (
          <div className="rounded-md border border-input bg-muted p-3 text-sm">
            <p className="font-semibold">{demo("logins")}</p>
            <ul>
              {DEMO_LOGINS.map((login) => (
                <li key={login.phone}>
                  {roles(login.role)}: <span className="font-mono">{login.phone}</span>
                </li>
              ))}
            </ul>
            <p>
              {demo("password")}: <span className="font-mono">{DEMO_PASSWORD}</span>
            </p>
          </div>
        )}
      </Card>
    </main>
  );
}
