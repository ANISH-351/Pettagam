"use client";

import { Pencil, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { BottomPanel, PANEL_FORM, PanelBody, PanelFooter } from "@/components/shared/bottom-panel";
import { describedBy, FormBanner, FormField } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { useFieldIds, useFormAction } from "@/components/shared/use-form";
import { useUrlPanelFor } from "@/components/shared/use-url-panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { IDLE } from "@/lib/forms";
import { saveOldDueAction } from "../old-dues";
import { OLD_NUMBER_MAX } from "../schemas";

export type OldDueValues = { id: string; stamp: string; invoiceDate: string; amount: string; number: string };

const useChangePanel = () => useUrlPanelFor("change");

/** `id` "new" adds one. */
export function OldDueButton({ id, name }: { id: string; name?: string }) {
  const t = useTranslations("invoices");
  const { show } = useChangePanel();
  return id === "new" ? (
    <Button onClick={() => show("new")}>
      <Plus aria-hidden />
      {t("addOldDue")}
    </Button>
  ) : (
    <Button variant="ghost" size="icon" aria-label={t("changeName", { number: name ?? "" })} title={t("change")} onClick={() => show(id)}>
      <Pencil aria-hidden />
    </Button>
  );
}

export function OldDuePanel({
  customer,
  saved,
  today,
}: {
  customer: { id: string; name: string };
  /** Those that can still be changed. */
  saved: OldDueValues[];
  /** "YYYY-MM-DD", India time. */
  today: string;
}) {
  const t = useTranslations("invoices");
  const { id, close } = useChangePanel();
  const bill = saved.find((one) => one.id === id);
  return (
    <BottomPanel
      open={id === "new" || bill !== undefined}
      onClose={close}
      title={bill ? t("editTitle", { number: bill.number }) : t("addOldDue")}
      description={customer.name}
      startTyping
    >
      <OldDueForm key={bill?.stamp ?? "new"} customerId={customer.id} bill={bill} today={today} onDone={close} />
    </BottomPanel>
  );
}

function OldDueForm({
  customerId,
  bill,
  today,
  onDone,
}: {
  customerId: string;
  bill: OldDueValues | undefined;
  today: string;
  onDone: () => void;
}) {
  const t = useTranslations("invoices");
  const tc = useTranslations("common");
  const fid = useFieldIds();
  const { state, formAction, pending, formRef, formKey } = useFormAction(saveOldDueAction, IDLE, { onSuccess: onDone });
  const errors = state.fieldErrors ?? {};
  const values = { ...bill, ...state.values };
  return (
    <form ref={formRef} key={formKey} action={formAction} className={PANEL_FORM} noValidate>
      <input type="hidden" name="customerId" value={customerId} />
      {bill && (
        <>
          <input type="hidden" name="id" value={bill.id} />
          <input type="hidden" name="stamp" value={bill.stamp} />
        </>
      )}
      <PanelBody>
        <FormBanner message={state.status === "error" ? state.message : undefined} />
        <FormField id={fid("amount")} label={t("openAmount")} hint={t("openAmountHint")} error={errors.amount}>
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted-foreground" aria-hidden>
              ₹
            </span>
            <Input
              id={fid("amount")}
              name="amount"
              defaultValue={values.amount}
              inputMode="decimal"
              maxLength={18}
              autoComplete="off"
              className="pl-7 text-lg tabular-nums"
              aria-invalid={!!errors.amount}
              aria-describedby={describedBy(fid("amount"), t("openAmountHint"), errors.amount)}
            />
          </div>
        </FormField>
        <FormField id={fid("invoiceDate")} label={t("billDate")} hint={t("billDateHint")} error={errors.invoiceDate}>
          <Input
            id={fid("invoiceDate")}
            type="date"
            name="invoiceDate"
            defaultValue={values.invoiceDate}
            max={today}
            aria-invalid={!!errors.invoiceDate}
            aria-describedby={describedBy(fid("invoiceDate"), t("billDateHint"), errors.invoiceDate)}
          />
        </FormField>
        <FormField
          id={fid("number")}
          label={t("billNumber")}
          hint={t("billNumberHint")}
          optionalLabel={tc("optional")}
          error={errors.number}
        >
          <Input
            id={fid("number")}
            name="number"
            defaultValue={values.number}
            maxLength={OLD_NUMBER_MAX}
            autoComplete="off"
            aria-invalid={!!errors.number}
            aria-describedby={describedBy(fid("number"), t("billNumberHint"), errors.number)}
          />
        </FormField>
      </PanelBody>
      <PanelFooter>
        <SubmitButton size="lg" pending={pending} pendingLabel={tc("saving")}>
          {tc("save")}
        </SubmitButton>
      </PanelFooter>
    </form>
  );
}
