"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { FormBanner, FormField, FormSection, describedBy } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { useFieldIds, useFormAction } from "@/components/shared/use-form";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import type { DocType } from "@/generated/prisma/enums";
import { IDLE } from "@/lib/forms";
import { cleanPrefix, formatDocNumber, PREFIX_PATTERN } from "@/lib/numbering";
import { saveDocumentsAction } from "../actions";

export type DocumentsValues = {
  quotationPrefix: string;
  orderPrefix: string;
  invoicePrefix: string;
  receiptPrefix: string;
  nextNumber_QUOTATION: string;
  nextNumber_ORDER: string;
  nextNumber_INVOICE: string;
  nextNumber_RECEIPT: string;
  defaultCreditDays: string;
  quoteValidityDays: string;
  followUpDays: string;
  docLanguage: string;
  roundOffTotals: string; // "on" | ""
  quotationTerms: string;
  invoiceTerms: string;
};

const ROWS: { docType: DocType; prefixField: keyof DocumentsValues; numberField: keyof DocumentsValues }[] = [
  { docType: "QUOTATION", prefixField: "quotationPrefix", numberField: "nextNumber_QUOTATION" },
  { docType: "ORDER", prefixField: "orderPrefix", numberField: "nextNumber_ORDER" },
  { docType: "INVOICE", prefixField: "invoicePrefix", numberField: "nextNumber_INVOICE" },
  { docType: "RECEIPT", prefixField: "receiptPrefix", numberField: "nextNumber_RECEIPT" },
];

export function DocumentsForm({
  saved,
  fy,
  fyLabel,
}: {
  saved: DocumentsValues;
  fy: string;
  fyLabel: string;
}) {
  const t = useTranslations("settings.documents");
  const tc = useTranslations("common");
  const tDoc = useTranslations("docTypes");
  const tLang = useTranslations("languages");
  const { state, formAction, pending, formRef, formKey } = useFormAction(saveDocumentsAction, IDLE);
  const fid = useFieldIds();

  const values = (state.status === "error" && state.values ? state.values : saved) as DocumentsValues;
  const errors = state.fieldErrors ?? {};
  const field = (name: keyof DocumentsValues, hint?: string) => ({
    id: fid(name),
    name,
    defaultValue: values[name],
    "aria-invalid": !!errors[name],
    "aria-describedby": describedBy(fid(name), hint, errors[name]),
  });

  // Prefix and next number are kept in state so the "Next: INV-2627-0001" preview follows the typing.
  const [numbers, setNumbers] = useState<Record<string, string>>(() =>
    Object.fromEntries(ROWS.flatMap((row) => [
      [row.prefixField, saved[row.prefixField]],
      [row.numberField, saved[row.numberField]],
    ])),
  );
  const preview = (prefixField: string, numberField: string) => {
    const prefix = numbers[prefixField];
    const n = Number(numbers[numberField]);
    return PREFIX_PATTERN.test(prefix) && Number.isInteger(n) && n >= 1 && n <= 99999
      ? formatDocNumber(prefix, fy, n)
      : null;
  };

  return (
    <form ref={formRef} key={formKey} action={formAction} className="grid gap-5" noValidate>
      <FormBanner message={state.status === "error" ? state.message : undefined} />

      <FormSection title={t("numbersSection")} description={t("numbersHelp")}>
        <p className="text-sm font-medium">{t("financialYear", { fy: fyLabel })}</p>
        <div className="grid gap-4">
          {ROWS.map(({ docType, prefixField, numberField }) => {
            const next = preview(prefixField, numberField);
            return (
              <fieldset key={docType} className="grid gap-3 rounded-lg border p-3 sm:grid-cols-[10rem_10rem_1fr] sm:items-start">
                <legend className="px-1 text-sm font-semibold">{tDoc(docType)}</legend>
                <FormField id={fid(prefixField)} label={t("prefix")} error={errors[prefixField]}>
                  <Input
                    id={fid(prefixField)}
                    name={prefixField}
                    value={numbers[prefixField]}
                    onChange={(event) =>
                      setNumbers((current) => ({ ...current, [prefixField]: cleanPrefix(event.target.value) }))
                    }
                    maxLength={5}
                    autoCapitalize="characters"
                    autoCorrect="off"
                    spellCheck={false}
                    className="uppercase"
                    aria-invalid={!!errors[prefixField]}
                    aria-describedby={describedBy(fid(prefixField), undefined, errors[prefixField])}
                  />
                </FormField>
                <FormField id={fid(numberField)} label={t("nextNumber")} error={errors[numberField]}>
                  <Input
                    id={fid(numberField)}
                    name={numberField}
                    value={numbers[numberField]}
                    onChange={(event) =>
                      setNumbers((current) => ({ ...current, [numberField]: event.target.value.replace(/\D/g, "") }))
                    }
                    inputMode="numeric"
                    maxLength={5}
                    className="tabular-nums"
                    aria-invalid={!!errors[numberField]}
                    aria-describedby={describedBy(fid(numberField), undefined, errors[numberField])}
                  />
                </FormField>
                <p className="text-sm font-medium text-muted-foreground tabular-nums sm:pt-9" aria-live="polite">
                  {next && t("example", { number: next })}
                </p>
              </fieldset>
            );
          })}
        </div>
      </FormSection>

      <FormSection title={t("defaultsSection")}>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id={fid("defaultCreditDays")} label={t("creditDays")} hint={t("creditDaysHint")} error={errors.defaultCreditDays}>
            <Input {...field("defaultCreditDays", t("creditDaysHint"))} inputMode="numeric" maxLength={3} className="tabular-nums" />
          </FormField>
          <FormField id={fid("quoteValidityDays")} label={t("quoteValidity")} error={errors.quoteValidityDays}>
            <Input {...field("quoteValidityDays")} inputMode="numeric" maxLength={3} className="tabular-nums" />
          </FormField>
        </div>
        <FormField id={fid("followUpDays")} label={t("followUpDays")} hint={t("followUpDaysHint")} error={errors.followUpDays}>
          <Input {...field("followUpDays", t("followUpDaysHint"))} inputMode="text" maxLength={30} className="tabular-nums" />
        </FormField>
        <FormField id={fid("docLanguage")} label={t("docLanguage")} hint={t("docLanguageHint")} error={errors.docLanguage}>
          <NativeSelect {...field("docLanguage", t("docLanguageHint"))}>
            <NativeSelectOption value="EN">{tLang("EN")}</NativeSelectOption>
            <NativeSelectOption value="TA">{tLang("TA")}</NativeSelectOption>
          </NativeSelect>
        </FormField>
        <label htmlFor={fid("roundOffTotals")} className="flex min-h-11 cursor-pointer items-start gap-3">
          <input
            id={fid("roundOffTotals")}
            name="roundOffTotals"
            type="checkbox"
            defaultChecked={values.roundOffTotals === "on"}
            className="mt-0.5 size-5 shrink-0 accent-primary"
            aria-describedby={fid("roundOffTotals-hint")}
          />
          <span>
            <span className="block text-sm font-medium">{t("roundOff")}</span>
            <span id={fid("roundOffTotals-hint")} className="block text-sm text-muted-foreground">
              {t("roundOffHint")}
            </span>
          </span>
        </label>
      </FormSection>

      <FormSection title={t("termsSection")}>
        <FormField id={fid("quotationTerms")} label={t("quotationTerms")} optionalLabel={tc("optional")} error={errors.quotationTerms}>
          <Textarea {...field("quotationTerms")} rows={5} maxLength={3000} placeholder={t("termsPlaceholder")} />
        </FormField>
        <FormField id={fid("invoiceTerms")} label={t("invoiceTerms")} optionalLabel={tc("optional")} error={errors.invoiceTerms}>
          <Textarea {...field("invoiceTerms")} rows={5} maxLength={3000} placeholder={t("termsPlaceholder")} />
        </FormField>
      </FormSection>

      <div className="flex justify-end">
        <SubmitButton size="lg" className="w-full sm:w-auto" pending={pending} pendingLabel={tc("saving")}>
          {tc("save")}
        </SubmitButton>
      </div>
    </form>
  );
}
