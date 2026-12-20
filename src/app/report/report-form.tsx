"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/form-fields";
import { localName } from "@/lib/builtin-names";
import { SEVERITY_SCALE } from "@/lib/severity";

type Option = { id: string; name: string };

const choice =
  "flex cursor-pointer items-start gap-2 rounded-md border border-input p-3 text-sm has-checked:border-primary has-checked:bg-accent";

// Shrinks the photo and redraws it, which also leaves its location data behind.
async function toJpegBase64(file: File): Promise<string> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 1280 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.7).split(",")[1]!;
}

// The value a datetime-local input expects, in the phone's own time.
function localNow() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export function ReportForm({
  departments,
  types,
  signedInName,
  allowPhoto,
}: {
  departments: Option[];
  types: Option[];
  signedInName: string | null;
  allowPhoto: boolean;
}) {
  const locale = useLocale();
  const t = useTranslations("report");
  const severity = useTranslations("severity");
  const errors = useTranslations("errors");
  const [anonymous, setAnonymous] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [sentNumber, setSentNumber] = useState<number | null>(null);
  const occurred = useRef<HTMLInputElement>(null);

  // Filled in after loading, so it is the phone's time and not the server's.
  useEffect(() => {
    if (occurred.current && !occurred.current.value) occurred.current.value = localNow();
  }, [sentNumber]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (key: string) => String(form.get(key) ?? "");
    setSending(true);
    setError("");

    let photo: string | null = null;
    const file = form.get("photo");
    if (file instanceof File && file.size > 0) {
      try {
        photo = await toJpegBase64(file);
      } catch {
        setError(errors("BAD_PHOTO"));
        setSending(false);
        return;
      }
    }

    try {
      const response = await fetch("/api/public/incidents", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          description: text("description"),
          departmentId: text("departmentId"),
          typeId: text("typeId"),
          severity: text("severity"),
          occurredAt: new Date(text("occurredAt")).toISOString(),
          patientRef: text("patientRef"),
          contact: anonymous ? "" : text("contact"),
          anonymous,
          photo,
        }),
      });
      const body = await response.json();
      if (response.ok) setSentNumber(body.number);
      else if (body.error.code === "BAD_REQUEST") setError(t("invalid"));
      else setError(errors(body.error.code));
    } catch {
      setError(t("offline"));
    }
    setSending(false);
  }

  if (sentNumber !== null) {
    return (
      <div role="status" className="space-y-4 rounded-xl border bg-card p-6">
        <h2 className="text-lg font-semibold text-primary">{t("thanks")}</h2>
        <p>{t("reference", { number: sentNumber })}</p>
        <Button
          type="button"
          onClick={() => {
            setAnonymous(false);
            setSentNumber(null);
          }}
        >
          {t("another")}
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <Field label={t("description")}>
        <textarea
          name="description"
          required
          minLength={5}
          maxLength={4000}
          rows={4}
          className="w-full rounded-md border border-input bg-background p-3 text-base focus-visible:outline-2 focus-visible:outline-ring"
        />
        <span className="block font-normal text-destructive">{t("noNames")}</span>
      </Field>

      <Field label={t("where")}>
        <Select name="departmentId" required defaultValue="">
          <option value="" disabled>
            {t("choose")}
          </option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {localName(d.name, locale)}
            </option>
          ))}
        </Select>
      </Field>

      <fieldset>
        <legend className="mb-1 text-sm font-medium">{t("type")}</legend>
        <div className="grid grid-cols-2 gap-2">
          {types.map((type) => (
            <label key={type.id} className={choice}>
              <input type="radio" name="typeId" value={type.id} required />
              {localName(type.name, locale)}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-1 text-sm font-medium">{t("severity")}</legend>
        <div className="space-y-2">
          {SEVERITY_SCALE.map((level) => (
            <label key={level} className={choice}>
              <input type="radio" name="severity" value={level} required className="mt-1" />
              <span>
                <span className="font-semibold">{severity(`${level}.name`)}</span>
                <span className="block text-muted-foreground">
                  {severity(`${level}.description`)}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <Field label={t("when")}>
        <Input ref={occurred} type="datetime-local" name="occurredAt" required />
      </Field>

      <div className="rounded-md border border-input p-3">
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input
            type="checkbox"
            className="size-5 accent-primary"
            checked={anonymous}
            onChange={(event) => setAnonymous(event.target.checked)}
          />
          {t("anonymous")}
        </label>
        <p className="mt-1 text-sm text-muted-foreground">
          {anonymous
            ? t("anonymousOn")
            : signedInName
              ? t("named", { name: signedInName })
              : t("unnamed")}
        </p>
      </div>

      <details className="space-y-3">
        <summary className="cursor-pointer text-sm font-medium text-primary">{t("more")}</summary>
        <Field label={t("patientRef")} className="mt-3">
          <Input name="patientRef" maxLength={30} pattern=".*[0-9].*" autoComplete="off" />
        </Field>
        {!anonymous && (
          <Field label={t("contact")}>
            <Input name="contact" maxLength={100} />
          </Field>
        )}
        {allowPhoto && (
          <Field label={t("photo")}>
            <Input type="file" name="photo" accept="image/*" className="py-2" />
            <span className="block font-normal text-muted-foreground">{t("photoHelp")}</span>
          </Field>
        )}
      </details>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" className="w-full" disabled={sending}>
        {sending ? t("sending") : t("submit")}
      </Button>
    </form>
  );
}
