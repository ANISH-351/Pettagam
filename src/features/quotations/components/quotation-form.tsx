"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { FormBanner, FormField, FormSection, describedBy } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { useFieldIds, useFormAction } from "@/components/shared/use-form";
import { useUnsavedGuard } from "@/components/shared/use-unsaved-guard";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DuesLine } from "@/features/money/components/dues-line";
import { CustomerPicker } from "@/features/documents/components/customer-picker";
import {
  errorsOf,
  nextOnEnter,
  SaveBar,
  sendByHand,
  useDocumentParts,
  useFreshStart,
  type FormCompany,
  type FreshForm,
  type PartsStart,
} from "@/features/documents/components/document-form";
import { ItemPicker, type ItemList } from "@/features/documents/components/item-picker";
import { LineEditor } from "@/features/documents/components/line-editor";
import { TotalsList } from "@/features/documents/components/totals-list";
import type { FormState } from "@/lib/forms";
import { saveQuotationAction, type QuoteFormData } from "../actions";
import { quoteHref } from "../list-url";
import { NOTES_MAX, TERMS_MAX, type QUOTE_FIELDS } from "../schemas";

type QuoteValues = Record<(typeof QUOTE_FIELDS)[number], string>;

/** What the form starts from. */
export type QuoteStart = PartsStart & {
  /** Changes whenever the start does: the day for a new quotation, the last change for a saved one. */
  stamp: string;
  id?: string;
  enquiryId?: string;
  values: QuoteValues;
};

type FormProps = {
  start: QuoteStart;
  /** The customer can't be changed any more. */
  customerFixed: boolean;
  /** The next version of a sent quotation: its number. */
  revision?: number;
  company: FormCompany;
  firstItems: ItemList;
  categories: string[];
  hsnCodes: string[];
  /** Owner: a deleted customer with the same number can be brought back from the warning. */
  canRestore: boolean;
};

export function QuotationForm({ start, ...props }: FormProps) {
  const { key, form } = useFreshStart(start);
  return <Form key={key} {...props} {...form} />;
}

const IDLE: FormState<QuoteFormData> = { status: "idle" };

function Form({
  start,
  customerFixed,
  revision,
  company,
  firstItems,
  categories,
  hsnCodes,
  canRestore,
  dirty,
  finished,
  onTouched,
  onFinished,
  onLeave,
}: Omit<FormProps, "start"> & FreshForm<QuoteStart>) {
  const t = useTranslations("quotations");
  const td = useTranslations("documents");
  const tc = useTranslations("common");
  const router = useRouter();
  const fid = useFieldIds();
  const { state, formAction, pending, formRef } = useFormAction(saveQuotationAction, IDLE, {
    onSuccess: ({ data }) => {
      onFinished();
      if (data?.id) router.replace(quoteHref(data.id, { send: data.send }));
    },
  });
  const [intent, setIntent] = useState("save");
  const saving = pending || finished;
  useUnsavedGuard(dirty && !saving, t("leaveQuestion"), onLeave);

  const [values, setValues] = useState(start.values);
  const errors = errorsOf(state);
  const parts = useDocumentParts({ start, company, fid, onTouched });
  const { customer, added, lines, rates, tax, result } = parts;

  const field = (name: keyof QuoteValues, hint?: string) => ({
    id: fid(name),
    name,
    value: values[name],
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      onTouched();
      setValues((now) => ({ ...now, [name]: event.target.value }));
    },
    "aria-invalid": !!errors[name],
    "aria-describedby": describedBy(fid(name), hint, errors[name]),
  });

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    if (saving) event.preventDefault();
    else sendByHand(event, formAction, (data) => setIntent(String(data.get("intent") ?? "save")));
  };
  const saveLabel = revision ? t("saveVersion", { version: revision }) : t("saveDraft");

  return (
    <>
      <form ref={formRef} action={formAction} onSubmit={submit} onKeyDown={nextOnEnter} className="grid grid-cols-1 gap-5" noValidate>
        {start.id && (
          <>
            <input type="hidden" name="id" value={start.id} />
            <input type="hidden" name="stamp" value={start.stamp} />
          </>
        )}
        {start.enquiryId && <input type="hidden" name="enquiryId" value={start.enquiryId} />}
        <input type="hidden" name="customerId" value={customer?.id ?? ""} />
        <input type="hidden" name="lines" value={parts.json} />

        <FormBanner message={state.status === "error" ? state.message : undefined} />

        <FormSection title={td("customer")}>
          <CustomerPicker
            fid={fid}
            customer={customer}
            fixed={customerFixed}
            added={added}
            note={start.added ? td("customerFromEnquiry", { name: start.added.name }) : td("customerNewNote")}
            errors={errors}
            duplicates={state.data?.duplicates ?? NONE}
            canRestore={canRestore}
            onPick={parts.pickCustomer}
            onAdd={parts.changeAdded}
          />
          {customer && <DuesLine customerId={customer.id} />}
        </FormSection>

        <LineEditor
          fid={fid}
          lines={lines}
          results={result.lines}
          rates={rates}
          withGst={tax.withGst}
          errors={errors}
          onChange={parts.changeLines}
          onAdd={parts.openPicker}
        />

        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[3fr_2fr]">
          <FormSection title={t("dates")} className="order-2 lg:order-1">
            <div className="grid grid-cols-1 gap-4 min-[22rem]:grid-cols-2">
              <FormField id={fid("quoteDate")} label={t("date")} error={errors.quoteDate}>
                <Input type="date" {...field("quoteDate")} />
              </FormField>
              <FormField id={fid("validUntil")} label={td("validUntil")} error={errors.validUntil}>
                <Input type="date" {...field("validUntil")} min={values.quoteDate || undefined} />
              </FormField>
            </div>
            <FormField id={fid("notes")} label={t("notes")} hint={t("notesHint")} optionalLabel={tc("optional")} error={errors.notes}>
              <Textarea {...field("notes", t("notesHint"))} rows={2} maxLength={NOTES_MAX} />
            </FormField>
            <FormField id={fid("terms")} label={t("terms")} hint={t("termsHint")} optionalLabel={tc("optional")} error={errors.terms}>
              <Textarea {...field("terms", t("termsHint"))} rows={4} maxLength={TERMS_MAX} />
            </FormField>
          </FormSection>
          <FormSection title={td("total")} className="order-1 lg:order-2">
            <p className="text-sm text-muted-foreground">{parts.taxNote}</p>
            <TotalsList totals={result.totals} tax={tax} t={td} />
          </FormSection>
        </div>

        <SaveBar total={result.totals.grandTotal}>
          <div className="grid grid-cols-[2fr_3fr] gap-2 sm:flex">
            <SubmitButton
              name="intent"
              value="save"
              variant="outline"
              className="h-auto min-h-11 whitespace-normal"
              pending={saving && intent === "save"}
              disabled={saving}
              pendingLabel={tc("saving")}
            >
              {saveLabel}
            </SubmitButton>
            <SubmitButton
              name="intent"
              value="send"
              className="h-auto min-h-11 whitespace-normal"
              pending={saving && intent === "send"}
              disabled={saving}
              pendingLabel={tc("saving")}
            >
              <MessageCircle className="hidden min-[24rem]:block" aria-hidden />
              {t("saveAndSend")}
            </SubmitButton>
          </div>
        </SaveBar>
      </form>

      <ItemPicker
        {...parts.picker}
        firstItems={firstItems}
        categories={categories}
        hsnCodes={hsnCodes}
      />
    </>
  );
}

const NONE: NonNullable<QuoteFormData["duplicates"]> = [];
