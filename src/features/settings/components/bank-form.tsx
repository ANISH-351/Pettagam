"use client";

import { useTranslations } from "next-intl";
import { FormBanner, FormField, FormSection, describedBy } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { useFieldIds, useFormAction } from "@/components/shared/use-form";
import { Input } from "@/components/ui/input";
import { IDLE } from "@/lib/forms";
import { saveBankAction } from "../actions";

export type BankValues = {
  bankName: string;
  bankAccountName: string;
  bankAccountNumber: string;
  bankIfsc: string;
  bankBranch: string;
  upiId: string;
  upiPayeeName: string;
  upiLinks: string; // "on" | ""
};

export function BankForm({ saved }: { saved: BankValues }) {
  const t = useTranslations("settings.bank");
  const tc = useTranslations("common");
  const { state, formAction, pending, formRef, formKey } = useFormAction(saveBankAction, IDLE);
  const fid = useFieldIds();

  const values = (state.status === "error" && state.values ? state.values : saved) as BankValues;
  const errors = state.fieldErrors ?? {};
  const field = (name: keyof BankValues, hint?: string) => ({
    id: fid(name),
    name,
    defaultValue: values[name],
    "aria-invalid": !!errors[name],
    "aria-describedby": describedBy(fid(name), hint, errors[name]),
  });
  const optional = tc("optional");

  return (
    <form ref={formRef} key={formKey} action={formAction} className="grid gap-5" noValidate>
      <FormBanner message={state.status === "error" ? state.message : undefined} />

      <FormSection title={t("bankSection")}>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id={fid("bankName")} label={t("bankName")} optionalLabel={optional} error={errors.bankName}>
            <Input {...field("bankName")} maxLength={100} />
          </FormField>
          <FormField id={fid("bankBranch")} label={t("branch")} optionalLabel={optional} error={errors.bankBranch}>
            <Input {...field("bankBranch")} maxLength={100} />
          </FormField>
        </div>
        <FormField id={fid("bankAccountName")} label={t("accountName")} optionalLabel={optional} error={errors.bankAccountName}>
          <Input {...field("bankAccountName")} maxLength={120} />
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id={fid("bankAccountNumber")} label={t("accountNumber")} optionalLabel={optional} error={errors.bankAccountNumber}>
            <Input {...field("bankAccountNumber")} inputMode="numeric" maxLength={24} autoComplete="off" className="tabular-nums" />
          </FormField>
          <FormField id={fid("bankIfsc")} label={t("ifsc")} optionalLabel={optional} error={errors.bankIfsc}>
            <Input
              {...field("bankIfsc")}
              maxLength={11}
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              className="uppercase tabular-nums"
            />
          </FormField>
        </div>
      </FormSection>

      <FormSection title={t("upiSection")}>
        <FormField id={fid("upiId")} label={t("upiId")} hint={t("upiIdHint")} optionalLabel={optional} error={errors.upiId}>
          <Input
            {...field("upiId", t("upiIdHint"))}
            inputMode="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            maxLength={100}
          />
        </FormField>
        <FormField id={fid("upiPayeeName")} label={t("upiName")} optionalLabel={optional} error={errors.upiPayeeName}>
          <Input {...field("upiPayeeName")} maxLength={100} />
        </FormField>
        <label htmlFor={fid("upiLinks")} className="flex min-h-11 cursor-pointer items-start gap-3">
          <input
            id={fid("upiLinks")}
            name="upiLinks"
            type="checkbox"
            defaultChecked={values.upiLinks === "on"}
            className="mt-0.5 size-5 shrink-0 accent-primary"
            aria-describedby={fid("upiLinks-hint")}
          />
          <span>
            <span className="block text-sm font-medium">{t("upiLinks")}</span>
            <span id={fid("upiLinks-hint")} className="block text-sm text-muted-foreground">
              {t("upiLinksHint")}
            </span>
          </span>
        </label>
      </FormSection>

      <div className="flex justify-end">
        <SubmitButton size="lg" className="w-full sm:w-auto" pending={pending} pendingLabel={tc("saving")}>
          {tc("save")}
        </SubmitButton>
      </div>
    </form>
  );
}
