"use client";

import { useRef } from "react";
import { useTranslations } from "next-intl";
import { FormBanner, FormField, FormSection, describedBy } from "@/components/shared/form-field";
import { PhoneInput } from "@/components/shared/phone-input";
import { StateSelect } from "@/components/shared/state-select";
import { SubmitButton } from "@/components/shared/submit-button";
import { useFieldIds, useFormAction } from "@/components/shared/use-form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { IDLE } from "@/lib/forms";
import { cleanGstin, isValidGstin } from "@/lib/gstin";
import { saveCompanyAction } from "../actions";

export type CompanyValues = {
  name: string;
  address: string;
  city: string;
  pincode: string;
  stateCode: string;
  gstin: string;
  phone: string;
  email: string;
};

export function CompanyForm({ saved }: { saved: CompanyValues }) {
  const t = useTranslations("settings.company");
  const tc = useTranslations("common");
  const { state, formAction, pending, formRef, formKey } = useFormAction(saveCompanyAction, IDLE);
  const fid = useFieldIds();
  const stateSelect = useRef<HTMLSelectElement>(null);

  const values = (state.status === "error" && state.values ? state.values : saved) as CompanyValues;
  const errors = state.fieldErrors ?? {};
  const field = (name: keyof CompanyValues, hint?: string) => ({
    id: fid(name),
    name,
    defaultValue: values[name],
    "aria-invalid": !!errors[name],
    "aria-describedby": describedBy(fid(name), hint, errors[name]),
  });

  return (
    <form ref={formRef} key={formKey} action={formAction} className="grid gap-5" noValidate>
      <FormBanner message={state.status === "error" ? state.message : undefined} />
      <FormSection>
        <FormField id={fid("name")} label={t("name")} error={errors.name}>
          <Input {...field("name")} required maxLength={120} autoComplete="organization" />
        </FormField>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id={fid("phone")} label={t("phone")} optionalLabel={tc("optional")} error={errors.phone}>
            <PhoneInput {...field("phone")} />
          </FormField>
          <FormField id={fid("email")} label={t("email")} optionalLabel={tc("optional")} error={errors.email}>
            <Input {...field("email")} type="email" inputMode="email" autoComplete="email" maxLength={191} />
          </FormField>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id={fid("gstin")} label={t("gstin")} hint={t("gstinHint")} optionalLabel={tc("optional")} error={errors.gstin}>
            <Input
              {...field("gstin", t("gstinHint"))}
              maxLength={20}
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              className="uppercase tabular-nums"
              onChange={(event) => {
                const gstin = cleanGstin(event.target.value);
                if (isValidGstin(gstin) && stateSelect.current) stateSelect.current.value = gstin.slice(0, 2);
              }}
            />
          </FormField>
          <FormField id={fid("stateCode")} label={t("state")} hint={t("stateHint")} error={errors.stateCode}>
            <StateSelect ref={stateSelect} currentCode={values.stateCode} {...field("stateCode", t("stateHint"))} />
          </FormField>
        </div>

        <FormField id={fid("address")} label={t("address")} optionalLabel={tc("optional")} error={errors.address}>
          <Textarea {...field("address")} rows={3} maxLength={500} autoComplete="street-address" />
        </FormField>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id={fid("city")} label={t("city")} optionalLabel={tc("optional")} error={errors.city}>
            <Input {...field("city")} maxLength={80} autoComplete="address-level2" />
          </FormField>
          <FormField id={fid("pincode")} label={t("pincode")} optionalLabel={tc("optional")} error={errors.pincode}>
            <Input {...field("pincode")} inputMode="numeric" maxLength={6} autoComplete="postal-code" className="tabular-nums" />
          </FormField>
        </div>
      </FormSection>

      <div className="flex justify-end">
        <SubmitButton size="lg" className="w-full sm:w-auto" pending={pending} pendingLabel={tc("saving")}>
          {tc("save")}
        </SubmitButton>
      </div>
    </form>
  );
}
