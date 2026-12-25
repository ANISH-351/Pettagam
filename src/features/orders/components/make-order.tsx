"use client";

import { useRouter } from "next/navigation";
import { ClipboardPlus } from "lucide-react";
import { useTranslations } from "next-intl";
import { BottomPanel, PANEL_FORM, PanelBody, PanelFooter } from "@/components/shared/bottom-panel";
import { FormBanner, FormField, describedBy } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { useFieldIds, useFormAction } from "@/components/shared/use-form";
import { useUrlPanel } from "@/components/shared/use-url-panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { FormState } from "@/lib/forms";
import { formatMoney } from "@/lib/money";
import { makeOrderAction, type OrderFormData } from "../actions";
import { orderHref } from "../list-url";
import { NOTES_MAX, PO_MAX } from "../schemas";
import { DeliveryField } from "./delivery-field";

export type MakeOrderProps = {
  quotationId: string;
  /** The version the person sees. */
  revision: number;
  /** "QT-2627-0001 · Sakthi Sports Wear" */
  label: string;
  /** "YYYY-MM-DD", India time. */
  today: string;
  /** "12-12-2026" when the quotation has expired. */
  expiredOn: string | null;
  /** The new total, when the GST isn't the same any more. */
  newTotal: string | null;
  /** Making the order also wins the quotation. */
  wins: boolean;
};

const IDLE: FormState<OrderFormData> = { status: "idle" };

/** "Make order" on a quotation: only the delivery date is asked for, everything else is copied. */
export function MakeOrder({ primary, ...props }: MakeOrderProps & { primary: boolean }) {
  const t = useTranslations("orders");
  const panel = useUrlPanel("order");
  return (
    <>
      <Button variant={primary ? "default" : "outline"} onClick={panel.show}>
        <ClipboardPlus aria-hidden />
        {t("make")}
      </Button>
      <BottomPanel open={panel.open} onClose={panel.close} title={t("make")} description={props.label}>
        <MakeForm {...props} />
      </BottomPanel>
    </>
  );
}

function MakeForm({ quotationId, revision, today, expiredOn, newTotal, wins }: MakeOrderProps) {
  const t = useTranslations("orders");
  const tc = useTranslations("common");
  const router = useRouter();
  const fid = useFieldIds();
  const { state, formAction, pending, formRef, formKey } = useFormAction(makeOrderAction, IDLE, {
    // In place of the open panel, so Back leads to the quotation.
    onSuccess: ({ data }) => data?.id && router.replace(orderHref(data.id)),
  });
  const errors = state.fieldErrors ?? {};
  const values = state.values ?? {};
  const saving = pending || state.status === "success";

  return (
    <form ref={formRef} key={formKey} action={formAction} className={PANEL_FORM} noValidate>
      <input type="hidden" name="quotationId" value={quotationId} />
      <input type="hidden" name="revision" value={revision} />
      <PanelBody>
        <FormBanner message={state.status === "error" ? state.message : undefined} />
        <p className="text-sm text-muted-foreground">
          {t("makeText")} {wins && t("makeWins")}
        </p>
        {[expiredOn && t("makeExpired", { date: expiredOn }), newTotal && t("makeTax", { amount: formatMoney(newTotal) })]
          .filter((note): note is string => Boolean(note))
          .map((note) => (
            <p key={note} className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950 ring-1 ring-amber-600/30">
              {note}
            </p>
          ))}
        <DeliveryField
          id={fid("deliveryDate")}
          name="deliveryDate"
          today={today}
          defaultValue={values.deliveryDate ?? ""}
          min={today}
          error={errors.deliveryDate}
        />
        <FormField id={fid("buyerPoNumber")} label={t("poNumber")} optionalLabel={tc("optional")} error={errors.buyerPoNumber}>
          <Input
            id={fid("buyerPoNumber")}
            name="buyerPoNumber"
            defaultValue={values.buyerPoNumber}
            maxLength={PO_MAX}
            autoComplete="off"
            aria-invalid={!!errors.buyerPoNumber}
            aria-describedby={describedBy(fid("buyerPoNumber"), undefined, errors.buyerPoNumber)}
          />
        </FormField>
        <FormField id={fid("notes")} label={t("notes")} hint={t("notesHint")} optionalLabel={tc("optional")} error={errors.notes}>
          <Textarea
            id={fid("notes")}
            name="notes"
            defaultValue={values.notes}
            rows={2}
            maxLength={NOTES_MAX}
            className="min-h-16"
            aria-invalid={!!errors.notes}
            aria-describedby={describedBy(fid("notes"), t("notesHint"), errors.notes)}
          />
        </FormField>
      </PanelBody>
      <PanelFooter>
        <SubmitButton size="lg" pending={saving} pendingLabel={tc("saving")}>
          {t("makeSave")}
        </SubmitButton>
      </PanelFooter>
    </form>
  );
}
