"use client";

import { useTranslations } from "next-intl";
import { startTransition, useActionState } from "react";

import type { ActionState } from "@/lib/run-action";
import { Button } from "@/components/ui/button";

// A form that runs a server action and shows its translated result.
export function ActionForm({
  action,
  submitLabel,
  variant,
  keepValues,
  children,
}: {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  submitLabel: string;
  variant?: "default" | "outline";
  // Long forms keep what was typed if saving fails, instead of being cleared.
  keepValues?: boolean;
  children?: React.ReactNode;
}) {
  const t = useTranslations();
  const [state, formAction, pending] = useActionState(action, {});

  return (
    <form
      action={formAction}
      onSubmit={
        keepValues
          ? (event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              startTransition(() => formAction(data));
            }
          : undefined
      }
      className="space-y-3"
    >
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
