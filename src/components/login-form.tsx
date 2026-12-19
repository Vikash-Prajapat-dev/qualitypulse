"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";

import { loginAction } from "@/app/actions/session";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form-fields";

export function LoginForm() {
  const t = useTranslations("login");
  const [state, action, pending] = useActionState(loginAction, {});

  return (
    <form action={action} className="space-y-4">
      <Field label={t("phone")}>
        <Input name="phone" type="tel" inputMode="numeric" autoComplete="username" required />
      </Field>
      <Field label={t("password")}>
        <Input name="password" type="password" autoComplete="current-password" required />
      </Field>
      {state.failed && (
        <p role="alert" className="text-sm text-destructive">
          {t("failed")}
        </p>
      )}
      <Button type="submit" className="w-full" disabled={pending}>
        {t("submit")}
      </Button>
    </form>
  );
}
