"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { FormBanner, FormField, FormSection, describedBy } from "@/components/shared/form-field";
import { PhoneInput } from "@/components/shared/phone-input";
import { StateSelect } from "@/components/shared/state-select";
import { SubmitButton } from "@/components/shared/submit-button";
import { useFieldIds, useFormAction } from "@/components/shared/use-form";
import { useServerCall } from "@/components/shared/use-server-call";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { FormState } from "@/lib/forms";
import { cleanGstin, isValidGstin } from "@/lib/gstin";
import { localPart } from "@/lib/phone";
import {
  checkDuplicatesAction,
  createCustomerAction,
  updateCustomerAction,
  type CustomerFormData,
} from "../actions";
import type { DuplicateMatch } from "../queries";
import type { CustomerField } from "../schemas";
import { DuplicateWarning } from "./duplicate-warning";
import { TagInput } from "./tag-input";

export type CustomerValues = Record<CustomerField, string>;

/** all = Owner, details = Sales (no credit terms), credit = Accounts (credit terms only). */
export type CustomerFormScope = "all" | "details" | "credit";

const MORE_FIELDS: CustomerField[] = [
  "contactPerson",
  "whatsappPhone",
  "email",
  "gstin",
  "address",
  "city",
  "pincode",
  "creditLimit",
  "creditDays",
  "tags",
  "notes",
];

export function CustomerForm({
  id,
  saved,
  scope,
  tagSuggestions,
  defaultCreditDays,
  canRestore,
  enquiryId,
  knownMatches = [],
}: {
  /** Missing when adding a new customer. */
  id?: string;
  saved: CustomerValues;
  scope: CustomerFormScope;
  tagSuggestions: string[];
  defaultCreditDays: number;
  /** Owner: a deleted customer with the same number can be brought back from the warning. */
  canRestore: boolean;
  /** Adding from an enquiry: saving links the two. */
  enquiryId?: string;
  /** Customers who already have the number the form starts with. */
  knownMatches?: DuplicateMatch[];
}) {
  const t = useTranslations("customers");
  const tc = useTranslations("common");
  const router = useRouter();
  const editing = id !== undefined;
  const initial: FormState<CustomerFormData> = { status: "idle" };
  const { state, formAction, pending, formRef, formKey } = useFormAction(
    editing ? updateCustomerAction : createCustomerAction,
    initial,
    {
      onSuccess: (next) =>
        next.data?.id && router.replace(`/customers/${next.data.id}${enquiryId ? "?tab=enquiries" : ""}`),
    },
  );
  const fid = useFieldIds();
  const stateSelect = useRef<HTMLSelectElement>(null);
  // What the check on leaving a field found, and the answer of the server it came after.
  const [typedMatches, setTypedMatches] = useState<{ after: unknown; matches: DuplicateMatch[] } | null>(null);
  const [, startCheck] = useServerCall({ quiet: true }); // the server checks it again on saving

  const values = (state.status === "error" && state.values ? state.values : saved) as CustomerValues;
  const errors = state.fieldErrors ?? {};
  const field = (name: CustomerField, hint?: string) => ({
    id: fid(name),
    name,
    defaultValue: values[name],
    "aria-invalid": !!errors[name],
    "aria-describedby": describedBy(fid(name), hint, errors[name]),
  });

  // "Is this the same customer?" as soon as the mobile, WhatsApp or GSTIN field is left.
  const checkDuplicates = () => {
    const form = formRef.current;
    if (!form || scope === "credit") return;
    const data = new FormData(form);
    const text = (name: CustomerField) => String(data.get(name) ?? "");
    // When editing, only what changed is checked: an old duplicate was already accepted. (The phone
    // fields show the number without the +91 it is saved with.)
    const changed = (name: "phone" | "whatsappPhone" | "gstin") =>
      editing && text(name) === localPart(saved[name]) ? "" : text(name);
    const typed = { phone: changed("phone"), whatsappPhone: changed("whatsappPhone"), gstin: changed("gstin") };
    if (!typed.phone && !typed.whatsappPhone && !typed.gstin) {
      setTypedMatches({ after: state, matches: [] });
      return;
    }
    startCheck(async () => {
      const matches = await checkDuplicatesAction({ ...typed, exceptId: id });
      setTypedMatches({ after: state, matches });
    });
  };
  // The newest answer counts: a number corrected after a failed save clears the warning.
  const atStart = state.status === "idle" ? knownMatches : [];
  const matches = typedMatches?.after === state ? typedMatches.matches : (state.data?.duplicates ?? atStart);

  const showDetails = scope !== "credit";
  const showCredit = scope !== "details";
  const moreOpen = MORE_FIELDS.some((name) => values[name] !== "" || errors[name]);
  const submitLabel = editing ? tc("saveChanges") : t("add");

  const creditFields = (
    <div className="grid gap-4 sm:grid-cols-2">
      <FormField id={fid("creditLimit")} label={t("creditLimit")} hint={t("creditLimitHint")} optionalLabel={tc("optional")} error={errors.creditLimit}>
        <Input {...field("creditLimit", t("creditLimitHint"))} inputMode="decimal" maxLength={20} className="tabular-nums" />
      </FormField>
      <FormField
        id={fid("creditDays")}
        label={t("creditDays")}
        hint={t("creditDaysHint", { days: defaultCreditDays })}
        optionalLabel={tc("optional")}
        error={errors.creditDays}
      >
        <Input
          {...field("creditDays", t("creditDaysHint", { days: defaultCreditDays }))}
          inputMode="numeric"
          maxLength={3}
          className="tabular-nums"
        />
      </FormField>
    </div>
  );

  return (
    <form ref={formRef} key={formKey} action={formAction} className="grid grid-cols-1 gap-5" noValidate>
      {/* Enter in a field presses the form's first submit button: this one, never "Add anyway" below. */}
      <button type="submit" hidden tabIndex={-1} aria-hidden />
      {editing && <input type="hidden" name="id" value={id} />}
      {enquiryId && <input type="hidden" name="enquiryId" value={enquiryId} />}
      <FormBanner message={state.status === "error" && !state.data?.duplicates ? state.message : undefined} />

      {showDetails && (
        <FormSection>
          <FormField id={fid("name")} label={t("name")} hint={t("nameHint")} error={errors.name}>
            <Input {...field("name", t("nameHint"))} required maxLength={120} autoComplete="organization" />
          </FormField>
          <FormField id={fid("phone")} label={t("phone")} hint={t("phoneHint")} optionalLabel={tc("optional")} error={errors.phone}>
            <PhoneInput {...field("phone", t("phoneHint"))} autoComplete="off" onBlur={checkDuplicates} />
          </FormField>
        </FormSection>
      )}

      <DuplicateWarning
        matches={matches}
        confirmLabel={editing ? t("saveAnyway") : t("addAnyway")}
        pending={pending}
        canRestore={canRestore}
        enquiryId={enquiryId}
      />

      {showDetails && (
        <details open={moreOpen} className="group rounded-xl bg-card ring-1 ring-foreground/10">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 font-semibold select-none sm:px-5 [&::-webkit-details-marker]:hidden">
            {tc("moreDetails")}
            <ChevronDown className="size-5 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          <div className="grid gap-4 border-t p-4 sm:p-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id={fid("contactPerson")} label={t("contactPerson")} optionalLabel={tc("optional")} error={errors.contactPerson}>
                <Input {...field("contactPerson")} maxLength={100} autoComplete="off" />
              </FormField>
              <FormField
                id={fid("whatsappPhone")}
                label={t("whatsappPhone")}
                hint={t("whatsappHint")}
                optionalLabel={tc("optional")}
                error={errors.whatsappPhone}
              >
                <PhoneInput {...field("whatsappPhone", t("whatsappHint"))} autoComplete="off" onBlur={checkDuplicates} />
              </FormField>
            </div>

            <FormField id={fid("email")} label={t("email")} optionalLabel={tc("optional")} error={errors.email}>
              <Input {...field("email")} type="email" inputMode="email" autoComplete="off" maxLength={191} />
            </FormField>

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
                  onBlur={checkDuplicates}
                />
              </FormField>
              <FormField id={fid("stateCode")} label={t("state")} hint={t("stateHint")} error={errors.stateCode}>
                <StateSelect ref={stateSelect} currentCode={values.stateCode} {...field("stateCode", t("stateHint"))} />
              </FormField>
            </div>

            <FormField id={fid("address")} label={t("address")} optionalLabel={tc("optional")} error={errors.address}>
              <Textarea {...field("address")} rows={3} maxLength={500} autoComplete="off" />
            </FormField>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id={fid("city")} label={t("city")} optionalLabel={tc("optional")} error={errors.city}>
                <Input {...field("city")} maxLength={80} autoComplete="off" />
              </FormField>
              <FormField id={fid("pincode")} label={t("pincode")} optionalLabel={tc("optional")} error={errors.pincode}>
                <Input {...field("pincode")} inputMode="numeric" maxLength={6} autoComplete="off" className="tabular-nums" />
              </FormField>
            </div>

            {showCredit && (
              <div className="grid gap-3 border-t pt-4">
                <h2 className="font-semibold">{t("creditSection")}</h2>
                {creditFields}
              </div>
            )}

            <FormField id={fid("tags")} label={t("tags")} hint={t("tagsHint")} optionalLabel={tc("optional")} error={errors.tags}>
              <TagInput
                id={fid("tags")}
                name="tags"
                defaultValue={values.tags}
                suggestions={tagSuggestions}
                placeholder={t("tagPlaceholder")}
                addLabel={t("addTag")}
                removeLabel={(tag) => t("removeTag", { tag })}
                invalid={!!errors.tags}
                describedBy={describedBy(fid("tags"), t("tagsHint"), errors.tags)}
              />
            </FormField>

            <FormField id={fid("notes")} label={t("notes")} optionalLabel={tc("optional")} error={errors.notes}>
              <Textarea {...field("notes")} rows={3} maxLength={1000} />
            </FormField>
          </div>
        </details>
      )}

      {!showDetails && <FormSection title={t("creditSection")}>{creditFields}</FormSection>}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Link
          href={editing ? `/customers/${id}` : enquiryId ? `/enquiries/${enquiryId}` : "/customers"}
          className={buttonVariants({ variant: "ghost", size: "lg" })}
        >
          {tc("cancel")}
        </Link>
        <SubmitButton size="lg" className="sm:w-auto" pending={pending} pendingLabel={tc("saving")}>
          {submitLabel}
        </SubmitButton>
      </div>
    </form>
  );
}
