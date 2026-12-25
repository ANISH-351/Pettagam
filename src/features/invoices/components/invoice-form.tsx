"use client";

import { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { FormBanner, FormField, FormSection, describedBy } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { useFieldIds, useFormAction } from "@/components/shared/use-form";
import { useUnsavedGuard } from "@/components/shared/use-unsaved-guard";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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
import { LineEditor, type LineDraft } from "@/features/documents/components/line-editor";
import { TotalsList } from "@/features/documents/components/totals-list";
import type { DocCustomer } from "@/features/documents/queries";
import { addDays, parseISODate, toISODate } from "@/lib/dates";
import type { FormState } from "@/lib/forms";
import { D, formatMoney } from "@/lib/money";
import { heldMoneyAction, saveInvoiceAction, type InvoiceFormData } from "../actions";
import { followQuantity, type Ordered } from "../from-order";
import { invoiceHref } from "../list-url";
import { MAX_CREDIT_DAYS, NOTES_MAX, PO_MAX, SHIP_TO_MAX, TERMS_MAX, type INVOICE_FIELDS } from "../schemas";

type Typed = Record<Exclude<(typeof INVOICE_FIELDS)[number], "dueDate">, string>;

/** What the form starts from. */
export type InvoiceStart = PartsStart & {
  /** Changes whenever the start does. */
  stamp: string;
  id?: string;
  /** The order it bills, with what was billed of it when the form was opened. */
  order: { id: string; number: string; billed: string } | null;
  ordered: Record<string, Ordered>;
  orderLines: LineDraft[];
  /** Money we hold that this invoice may take off: "50000.00". */
  held: string;
  /** Between which days the invoice can be dated. */
  dates: { min: string | null; max: string };
  /** A due date of its own; null = the credit days of the customer. */
  dueTyped: string | null;
  values: Typed;
};

type FormProps = {
  start: InvoiceStart;
  company: FormCompany;
  usualCreditDays: number;
  firstItems: ItemList;
  categories: string[];
  hsnCodes: string[];
  canAddItems: boolean;
  canAddCustomers: boolean;
  /** Owner: a deleted customer with the same number can be brought back from the warning. */
  canRestore: boolean;
};

export function InvoiceForm({ start, ...props }: FormProps) {
  const { key, form } = useFreshStart(start);
  return <Form key={key} {...props} {...form} />;
}

const IDLE: FormState<InvoiceFormData> = { status: "idle" };
const NONE: NonNullable<InvoiceFormData["duplicates"]> = [];

function Form({
  start,
  company,
  usualCreditDays,
  firstItems,
  categories,
  hsnCodes,
  canAddItems,
  canAddCustomers,
  canRestore,
  dirty,
  finished,
  onTouched,
  onFinished,
  onLeave,
}: Omit<FormProps, "start"> & FreshForm<InvoiceStart>) {
  const t = useTranslations("invoices");
  const td = useTranslations("documents");
  const tc = useTranslations("common");
  const router = useRouter();
  const fid = useFieldIds();
  const { state, formAction, pending, formRef } = useFormAction(saveInvoiceAction, IDLE, {
    onSuccess: ({ data }) => {
      onFinished();
      if (data?.id) router.replace(invoiceHref(data.id));
    },
  });
  const saving = pending || finished;
  useUnsavedGuard(dirty && !saving, t("leaveQuestion"), onLeave);

  const [values, setValues] = useState(start.values);
  const [dueTyped, setDueTyped] = useState(start.dueTyped);
  const [held, setHeld] = useState(start.held);
  const errors = errorsOf(state);

  // ── What we hold for another customer (only a direct invoice can change it) ──
  const wanted = useRef(start.customer?.id);
  const loadHeld = (customer: DocCustomer | null) => {
    wanted.current = customer?.id;
    setHeld("0.00");
    if (!customer) return;
    heldMoneyAction(customer.id)
      .then((amount) => wanted.current === customer.id && setHeld(amount))
      .catch(() => undefined); // no connection: only this line is missing, the server takes it off all the same
  };

  // ── Lines of the order ──
  const { ordered, orderLines } = start;
  const adjust = useCallback(
    (before: LineDraft[], after: LineDraft[]) => followQuantity(before, after, ordered),
    [ordered],
  );
  const parts = useDocumentParts({
    start,
    company,
    fid,
    onTouched,
    onPicked: loadHeld,
    adjust,
    // An item of the order that was taken out, or is billed already, comes back as the line it was.
    lineFor: (item, lines) => orderLines.find((line) => line.itemId === item.id && !lines.some((one) => one.key === line.key)),
  });
  const { customer, added, lines, rates, tax, result } = parts;
  const total = result.totals.grandTotal;
  const advance = D.min(new D(held), total);

  const invoiceDate = parseISODate(values.invoiceDate);
  const usualDue = invoiceDate ? toISODate(addDays(invoiceDate, customer?.creditDays ?? usualCreditDays)) : "";
  const dueDate = dueTyped ?? usualDue;

  const field = (name: keyof Typed, hint?: string) => ({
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
  const dueHint = t("dueHint", { days: customer?.creditDays ?? usualCreditDays });

  return (
    <>
      <form
        ref={formRef}
        action={formAction}
        onSubmit={(event) => (saving ? event.preventDefault() : sendByHand(event, formAction))}
        onKeyDown={nextOnEnter}
        className="grid grid-cols-1 gap-5"
        noValidate
      >
        {start.id && (
          <>
            <input type="hidden" name="id" value={start.id} />
            <input type="hidden" name="stamp" value={start.stamp} />
          </>
        )}
        {start.order && (
          <>
            <input type="hidden" name="orderId" value={start.order.id} />
            <input type="hidden" name="billed" value={start.order.billed} />
          </>
        )}
        <input type="hidden" name="customerId" value={customer?.id ?? ""} />
        <input type="hidden" name="lines" value={parts.json} />

        <FormBanner message={state.status === "error" ? state.message : undefined} />

        <FormSection title={td("customer")}>
          <CustomerPicker
            fid={fid}
            customer={customer}
            fixed={start.order !== null}
            added={added}
            note={td("customerNewNote")}
            errors={errors}
            duplicates={state.data?.duplicates ?? NONE}
            canRestore={canRestore}
            onPick={parts.pickCustomer}
            onAdd={canAddCustomers ? parts.changeAdded : undefined}
          />
        </FormSection>

        <LineEditor
          fid={fid}
          lines={lines}
          results={result.lines}
          rates={rates}
          ordered={ordered}
          withGst={tax.withGst}
          errors={errors}
          onChange={parts.changeLines}
          onAdd={parts.openPicker}
        />

        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[3fr_2fr]">
          <FormSection title={t("detailsSection")}>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField id={fid("invoiceDate")} label={t("invoiceDate")} error={errors.invoiceDate}>
                <Input type="date" {...field("invoiceDate")} min={start.dates.min ?? undefined} max={start.dates.max} />
              </FormField>
              <FormField id={fid("dueDate")} label={t("dueDate")} hint={dueHint} error={errors.dueDate}>
                <Input
                  type="date"
                  id={fid("dueDate")}
                  name="dueDate"
                  value={dueDate}
                  min={values.invoiceDate || undefined}
                  max={invoiceDate ? toISODate(addDays(invoiceDate, MAX_CREDIT_DAYS)) : undefined}
                  onChange={(event) => {
                    onTouched();
                    setDueTyped(event.target.value);
                  }}
                  aria-invalid={!!errors.dueDate}
                  aria-describedby={describedBy(fid("dueDate"), dueHint, errors.dueDate)}
                />
              </FormField>
            </div>
            <FormField id={fid("buyerPoNumber")} label={t("poNumber")} optionalLabel={tc("optional")} error={errors.buyerPoNumber}>
              <Input {...field("buyerPoNumber")} maxLength={PO_MAX} autoComplete="off" />
            </FormField>
            <FormField
              id={fid("shipToAddress")}
              label={t("shipTo")}
              hint={t("shipToHint")}
              optionalLabel={tc("optional")}
              error={errors.shipToAddress}
            >
              <Textarea {...field("shipToAddress", t("shipToHint"))} rows={2} maxLength={SHIP_TO_MAX} />
            </FormField>
            <FormField id={fid("notes")} label={t("notes")} hint={t("notesHint")} optionalLabel={tc("optional")} error={errors.notes}>
              <Textarea {...field("notes", t("notesHint"))} rows={2} maxLength={NOTES_MAX} />
            </FormField>
            <FormField id={fid("terms")} label={t("terms")} optionalLabel={tc("optional")} error={errors.terms}>
              <Textarea {...field("terms")} rows={4} maxLength={TERMS_MAX} />
            </FormField>
          </FormSection>
          <FormSection title={td("total")}>
            <p className="text-sm text-muted-foreground">{parts.taxNote}</p>
            <TotalsList totals={result.totals} tax={tax} t={td} />
            {!advance.isZero() && (
              <dl className="grid gap-1.5 border-t pt-3 text-sm tabular-nums">
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">{t("advanceOff")}</dt>
                  <dd>− {formatMoney(advance)}</dd>
                </div>
                <div className="flex justify-between gap-4 text-base font-semibold">
                  <dt>{t("toPay")}</dt>
                  <dd>{formatMoney(total.minus(advance))}</dd>
                </div>
              </dl>
            )}
          </FormSection>
        </div>

        <SaveBar total={total} note={!advance.isZero() && `${t("advanceOff")} − ${formatMoney(advance)}`}>
          <SubmitButton size="lg" className="sm:min-w-40" pending={saving} pendingLabel={tc("saving")}>
            {t("save")}
          </SubmitButton>
        </SaveBar>
      </form>

      <ItemPicker {...parts.picker} firstItems={firstItems} categories={categories} hsnCodes={hsnCodes} canAdd={canAddItems} prices />
    </>
  );
}
