"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";

import type { ActionState } from "@/app/actions/admin";
import { Button } from "@/components/ui/button";

// A form that runs a server action and shows its translated result.
export function ActionForm({
  action,
  submitLabel,
  variant,
  children,
}: {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  submitLabel: string;
  variant?: "default" | "outline";
  children?: React.ReactNode;
}) {
  const t = useTranslations();
  const [state, formAction, pending] = useActionState(action, {});

  return (
    <form action={formAction} className="space-y-3">
      {children}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant={variant} disabled={pending}>
          {submitLabel}
        </Button>
        <p role="status" className={state.error ? "text-sm text-destructive" : "text-sm"}>
          {state.error
            ? t(`errors.${state.error}`)
            : state.ok
              ? state.added === undefined
                ? t("common.saved")
                : t("indicators.imported", { count: state.added })
              : ""}
        </p>
      </div>
    </form>
  );
}
