"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { FormBanner, describedBy } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { useFieldIds, useFormAction } from "@/components/shared/use-form";
import { buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { ImportType } from "@/generated/prisma/enums";
import type { FormState } from "@/lib/forms";

type MatchState = FormState<{ token: string }>;

export type MatchField = { key: string; label: string; required: boolean };
/** A column of the file: "B · Mobile No." with its first few values. */
export type FileColumn = { label: string; samples: string[] };
/** "When a row has no unit, use …" */
export type MatchDefault = { key: string; label: string; options: { value: string; label: string }[]; saved: string };

/** Step 3: which column of the file goes into which of our fields. */
export function MatchForm({
  type,
  action,
  basePath,
  token,
  fields,
  columns,
  saved,
  updateExisting,
  defaults,
}: {
  type: ImportType;
  action: (previous: MatchState, formData: FormData) => Promise<MatchState>;
  basePath: string;
  token: string;
  fields: MatchField[];
  columns: FileColumn[];
  saved: Record<string, number | null>;
  updateExisting: boolean;
  defaults: MatchDefault[];
}) {
  const t = useTranslations("imports");
  const router = useRouter();
  const fid = useFieldIds();
  // Controlled, so the sample values follow the picked column.
  const [matches, setMatches] = useState(saved);
  const [update, setUpdate] = useState(updateExisting);
  const [picked, setPicked] = useState(() => Object.fromEntries(defaults.map(({ key, saved: value }) => [key, value])));
  const initial: MatchState = { status: "idle" };
  const { state, formAction, pending, formRef, formKey } = useFormAction(action, initial, {
    onSuccess: () => router.push(`${basePath}?file=${token}&step=check`),
  });
  const errors = state.fieldErrors ?? {};

  const used = new Set(Object.values(matches));
  const unused = columns.filter((column, i) => !used.has(i) && column.samples.length > 0);

  return (
    <form ref={formRef} key={formKey} action={formAction} className="grid grid-cols-1 gap-5" noValidate>
      <input type="hidden" name="file" value={token} />
      <FormBanner message={state.status === "error" ? state.message : undefined} />

      <ul className="divide-y rounded-xl bg-card ring-1 ring-foreground/10">
        {fields.map((field) => {
          const id = fid(field.key);
          const column = matches[field.key];
          const error = errors[field.key];
          const samples = column === null ? null : columns[column]?.samples;
          return (
            <li key={field.key} className="grid gap-1.5 px-4 py-3 sm:grid-cols-[11rem_1fr] sm:items-center sm:gap-x-4 sm:px-5">
              <Label htmlFor={id}>
                {field.label}
                {field.required && <span className="font-normal text-muted-foreground">({t("required")})</span>}
              </Label>
              <NativeSelect
                id={id}
                name={field.key}
                value={column === null ? "" : String(column)}
                onChange={(event) => {
                  const value = event.target.value;
                  setMatches((current) => ({ ...current, [field.key]: value === "" ? null : Number(value) }));
                }}
                aria-invalid={!!error}
                aria-describedby={describedBy(id, samples, error)}
              >
                <NativeSelectOption value="">{t("notInFile")}</NativeSelectOption>
                {columns.map((option, i) => (
                  <NativeSelectOption key={i} value={String(i)}>
                    {option.label}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
              {error ? (
                <p id={`${id}-error`} role="alert" className="text-sm text-destructive sm:col-start-2">
                  {error}
                </p>
              ) : (
                samples && (
                  <p id={`${id}-hint`} className="text-sm break-words text-muted-foreground sm:col-start-2">
                    {samples.length > 0 ? t("samples", { values: samples.join(" · ") }) : t("noSamples")}
                  </p>
                )
              )}
            </li>
          );
        })}
      </ul>

      {unused.length > 0 && (
        <p className="text-sm break-words text-muted-foreground">
          {t("unusedColumns", { columns: unused.map((column) => column.label).join(", ") })}
        </p>
      )}

      {defaults.length > 0 && (
        <section className="grid grid-cols-1 gap-4 rounded-xl bg-card p-4 ring-1 ring-foreground/10 sm:grid-cols-2 sm:p-5">
          {defaults.map(({ key, label, options }) => {
            const id = fid(`default_${key}`);
            return (
              <div key={key} className="grid content-start gap-1.5">
                <Label htmlFor={id}>{label}</Label>
                <NativeSelect
                  id={id}
                  name={`default_${key}`}
                  value={picked[key]}
                  onChange={(event) => {
                    const { value } = event.target;
                    setPicked((current) => ({ ...current, [key]: value }));
                  }}
                >
                  <NativeSelectOption value="">{t("noDefault")}</NativeSelectOption>
                  {options.map((option) => (
                    <NativeSelectOption key={option.value} value={option.value}>
                      {option.label}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </div>
            );
          })}
        </section>
      )}

      <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl bg-card p-4 ring-1 ring-foreground/10 sm:px-5">
        <input
          type="checkbox"
          name="updateExisting"
          checked={update}
          onChange={(event) => setUpdate(event.target.checked)}
          className="mt-0.5 size-5 shrink-0 accent-primary"
        />
        <span className="grid gap-0.5">
          <span className="font-medium">{t(`${type}.updateExisting`)}</span>
          <span className="text-sm text-muted-foreground">{t(`${type}.updateExistingHint`)}</span>
        </span>
      </label>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Link href={basePath} className={buttonVariants({ variant: "ghost", size: "lg" })}>
          {t("otherFile")}
        </Link>
        <SubmitButton size="lg" pending={pending}>
          {t("checkRows")}
        </SubmitButton>
      </div>
    </form>
  );
}
