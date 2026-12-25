"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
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
import { saveOrderAction, type OrderFormData } from "../actions";
import { orderHref } from "../list-url";
import { NOTES_MAX, PO_MAX, type ORDER_FIELDS } from "../schemas";
import { DeliveryField } from "./delivery-field";

type OrderValues = Record<(typeof ORDER_FIELDS)[number], string>;

/** What the form starts from. */
export type OrderStart = PartsStart & {
  /** Changes whenever the start does: the day for a new order, the last change for a saved one. */
  stamp: string;
  id?: string;
  values: OrderValues;
};

type FormProps = {
  start: OrderStart;
  /** The customer can't be changed any more. */
  customerFixed: boolean;
  company: FormCompany;
  firstItems: ItemList;
  categories: string[];
  hsnCodes: string[];
  /** false for the Supervisor: only items and quantities. */
  prices: boolean;
  canAddItems: boolean;
  canAddCustomers: boolean;
  /** Owner: a deleted customer with the same number can be brought back from the warning. */
  canRestore: boolean;
  /** "YYYY-MM-DD", India time. */
  today: string;
};

export function OrderForm({ start, ...props }: FormProps) {
  const { key, form } = useFreshStart(start);
  return <Form key={key} {...props} {...form} />;
}

const IDLE: FormState<OrderFormData> = { status: "idle" };
const NONE: NonNullable<OrderFormData["duplicates"]> = [];

function Form({
  start,
  customerFixed,
  company,
  firstItems,
  categories,
  hsnCodes,
  prices,
  canAddItems,
  canAddCustomers,
  canRestore,
  today,
  dirty,
  finished,
  onTouched,
  onFinished,
  onLeave,
}: Omit<FormProps, "start"> & FreshForm<OrderStart>) {
  const t = useTranslations("orders");
  const td = useTranslations("documents");
  const tc = useTranslations("common");
  const router = useRouter();
  const fid = useFieldIds();
  const { state, formAction, pending, formRef } = useFormAction(saveOrderAction, IDLE, {
    onSuccess: ({ data }) => {
      onFinished();
      if (data?.id) router.replace(orderHref(data.id));
    },
  });
  const saving = pending || finished;
  useUnsavedGuard(dirty && !saving, t("leaveQuestion"), onLeave);

  const [values, setValues] = useState(start.values);
  const errors = errorsOf(state);
  const parts = useDocumentParts({ start, company, prices, fid, onTouched });
  const { customer, added, lines, rates, tax, result } = parts;

  const field = (name: keyof OrderValues, hint?: string) => ({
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
        <input type="hidden" name="customerId" value={customer?.id ?? ""} />
        <input type="hidden" name="lines" value={parts.json} />

        <FormBanner message={state.status === "error" ? state.message : undefined} />

        <FormSection title={td("customer")}>
          <CustomerPicker
            fid={fid}
            customer={customer}
            fixed={customerFixed}
            added={added}
            note={td("customerNewNote")}
            errors={errors}
            duplicates={state.data?.duplicates ?? NONE}
            canRestore={canRestore}
            onPick={parts.pickCustomer}
            onAdd={canAddCustomers ? parts.changeAdded : undefined}
          />
          {prices && customer && <DuesLine customerId={customer.id} />}
        </FormSection>

        <LineEditor
          fid={fid}
          lines={lines}
          results={result.lines}
          rates={rates}
          withGst={tax.withGst}
          prices={prices}
          errors={errors}
          onChange={parts.changeLines}
          onAdd={parts.openPicker}
        />

        <div className={prices ? "grid grid-cols-1 items-start gap-5 lg:grid-cols-[3fr_2fr]" : "grid grid-cols-1 gap-5"}>
          {/* The date box of "another day" reports its changes here, on their way up. */}
          <div onChange={onTouched} className="grid grid-cols-1 gap-5">
            <FormSection title={t("deliverySection")}>
              <DeliveryField
                id={fid("deliveryDate")}
                name="deliveryDate"
                today={today}
                defaultValue={start.values.deliveryDate}
                min={values.orderDate || undefined}
                error={errors.deliveryDate}
                onChoose={onTouched}
              />
              <FormField id={fid("notes")} label={t("notes")} hint={t("notesHint")} optionalLabel={tc("optional")} error={errors.notes}>
                <Textarea {...field("notes", t("notesHint"))} rows={3} maxLength={NOTES_MAX} />
              </FormField>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField id={fid("buyerPoNumber")} label={t("poNumber")} optionalLabel={tc("optional")} error={errors.buyerPoNumber}>
                  <Input {...field("buyerPoNumber")} maxLength={PO_MAX} autoComplete="off" />
                </FormField>
                <FormField id={fid("orderDate")} label={t("orderDate")} error={errors.orderDate}>
                  <Input type="date" {...field("orderDate")} max={today} />
                </FormField>
              </div>
            </FormSection>
          </div>
          {prices && (
            <FormSection title={td("total")}>
              <p className="text-sm text-muted-foreground">{parts.taxNote}</p>
              <TotalsList totals={result.totals} tax={tax} t={td} />
            </FormSection>
          )}
        </div>

        <SaveBar total={prices ? result.totals.grandTotal : undefined}>
          <SubmitButton size="lg" className="sm:min-w-40" pending={saving} pendingLabel={tc("saving")}>
            {t("save")}
          </SubmitButton>
        </SaveBar>
      </form>

      <ItemPicker
        {...parts.picker}
        firstItems={firstItems}
        categories={categories}
        hsnCodes={hsnCodes}
        canAdd={canAddItems}
        prices={prices}
      />
    </>
  );
}
