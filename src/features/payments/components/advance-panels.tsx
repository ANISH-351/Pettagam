"use client";

import { useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Ban, IndianRupee } from "lucide-react";
import { useTranslations } from "next-intl";
import { BottomPanel, PANEL_FORM, PanelBody, PanelFooter } from "@/components/shared/bottom-panel";
import { ChoiceButtons } from "@/components/shared/choice-buttons";
import { FormBanner, FormField, describedBy } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { useFieldIds, useFormAction } from "@/components/shared/use-form";
import { useUrlPanel } from "@/components/shared/use-url-panel";
import { WordsField } from "@/components/shared/words-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ChequeFields } from "@/features/cheques/components/cheque-fields";
import type { ChequeHints } from "@/features/cheques/queries";
import type { ChequeValues } from "@/features/cheques/schemas";
import { IDLE, type FormState } from "@/lib/forms";
import { formatMoney } from "@/lib/money";
import { cancelReceiptAction, recordAdvanceAction, type PaymentFormData } from "../actions";
import type { quickAmounts } from "../advance";
import { PAYMENT_MODES, PAYMENT_NOTE_MAX, REFERENCE_MAX, type ADVANCE_FIELDS } from "../schemas";
import { DoubtsBox } from "./doubts-box";

export type AdvanceValues = Record<(typeof ADVANCE_FIELDS)[number], string> & ChequeValues;

/** What the form knows for a cheque: about this customer, banks typed before, the last possible date. */
export type AdvanceCheques = { hints: ChequeHints; banks: string[]; lastDate: string };

/** "Record advance" with its panel: amount, date, how it was paid. */
export function RecordAdvance({
  orderId,
  label,
  left,
  quick,
  today,
  cheques,
  cancelled,
}: {
  orderId: string;
  /** "SO-2627-0001 · Sakthi Sports Wear" */
  label: string;
  /** "146475.00": what the order still has open. */
  left: string;
  quick: ReturnType<typeof quickAmounts>;
  /** "YYYY-MM-DD", India time. */
  today: string;
  cheques: AdvanceCheques;
  /** Cancelled receipts of the order: `?again=<id>` fills the form in with one of them. */
  cancelled: (AdvanceValues & { id: string })[];
}) {
  const t = useTranslations("payments");
  const panel = useUrlPanel("advance");
  const again = useSearchParams().get("again");
  return (
    <>
      <Button variant="outline" onClick={panel.show}>
        <IndianRupee aria-hidden />
        {t("record")}
      </Button>
      <BottomPanel open={panel.open} onClose={panel.close} title={t("record")} description={label} startTyping>
        <AdvanceForm
          orderId={orderId}
          left={left}
          quick={quick}
          today={today}
          cheques={cheques}
          filled={cancelled.find(({ id }) => id === again)}
          onDone={panel.close}
        />
      </BottomPanel>
    </>
  );
}

const START: FormState<PaymentFormData> = { status: "idle" };

function AdvanceForm({
  orderId,
  left,
  quick,
  today,
  cheques,
  filled,
  onDone,
}: {
  orderId: string;
  left: string;
  quick: ReturnType<typeof quickAmounts>;
  today: string;
  cheques: AdvanceCheques;
  filled?: AdvanceValues;
  onDone: () => void;
}) {
  const t = useTranslations("payments");
  const tq = useTranslations("cheques");
  const tc = useTranslations("common");
  const fid = useFieldIds();
  const amount = useRef<HTMLInputElement>(null);
  const { state, formAction, pending, formRef, formKey } = useFormAction(recordAdvanceAction, START, { onSuccess: onDone });
  const errors = state.fieldErrors ?? {};
  const values: Partial<AdvanceValues> = state.values ?? filled ?? {};
  const hint = t("leftOnOrder", { amount: formatMoney(left) });
  const doubts = state.status === "error" ? (state.data?.doubts ?? []) : [];
  const [mode, setMode] = useState(values.mode ?? "");
  const byCheque = mode === "CHEQUE";

  return (
    <form ref={formRef} key={formKey} action={formAction} className={PANEL_FORM} noValidate>
      <input type="hidden" name="orderId" value={orderId} />
      <PanelBody>
        <FormBanner message={state.status === "error" && doubts.length === 0 ? state.message : undefined} />
        <DoubtsBox doubts={doubts} saving={pending} button={{ name: "confirmed", value: doubts[0]?.key ?? "" }} />
        <div className="grid gap-2">
          <FormField id={fid("amount")} label={t("amount")} hint={hint} error={errors.amount}>
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted-foreground" aria-hidden>
                ₹
              </span>
              <Input
                ref={amount}
                id={fid("amount")}
                name="amount"
                defaultValue={values.amount}
                inputMode="decimal"
                maxLength={18}
                autoComplete="off"
                className="pl-7 text-lg tabular-nums"
                aria-invalid={!!errors.amount}
                aria-describedby={describedBy(fid("amount"), hint, errors.amount)}
              />
            </div>
          </FormField>
          <div role="group" aria-label={t("amount")} className="flex flex-wrap gap-2">
            {quick.map(({ share, amount: value }) => (
              <Button
                key={share}
                type="button"
                variant="outline"
                className="h-auto min-h-11 grow flex-col gap-0 py-1.5"
                onClick={() => {
                  if (amount.current) amount.current.value = value;
                }}
              >
                <span>{share === 100 ? t("all") : `${share}%`}</span>
                <span className="text-xs font-normal text-muted-foreground tabular-nums">{formatMoney(value)}</span>
              </Button>
            ))}
          </div>
        </div>
        <ChoiceButtons
          id={fid("mode")}
          name="mode"
          label={t("mode")}
          choices={PAYMENT_MODES.map((one) => ({ value: one, label: t(`modes.${one}`) }))}
          defaultValue={values.mode}
          error={errors.mode}
          onChoose={setMode}
        />
        {byCheque && (
          <ChequeFields fid={fid} values={values} errors={errors} hints={cheques.hints} banks={cheques.banks} lastDate={cheques.lastDate} />
        )}
        {/* Side by side when both labels fit; in Tamil on a phone they don't. */}
        <div className="flex flex-wrap gap-4 *:flex-1 *:basis-32">
          <FormField id={fid("paymentDate")} label={byCheque ? tq("receivedOn") : t("date")} error={errors.paymentDate}>
            <Input
              id={fid("paymentDate")}
              type="date"
              name="paymentDate"
              defaultValue={values.paymentDate ?? today}
              max={today}
              aria-invalid={!!errors.paymentDate}
              aria-describedby={describedBy(fid("paymentDate"), undefined, errors.paymentDate)}
            />
          </FormField>
          {!byCheque && (
            <FormField id={fid("reference")} label={t("reference")} optionalLabel={tc("optional")} error={errors.reference}>
              <Input
                id={fid("reference")}
                name="reference"
                defaultValue={values.reference}
                maxLength={REFERENCE_MAX}
                autoComplete="off"
                aria-invalid={!!errors.reference}
                aria-describedby={describedBy(fid("reference"), undefined, errors.reference)}
              />
            </FormField>
          )}
        </div>
        <FormField id={fid("note")} label={t("note")} optionalLabel={tc("optional")} error={errors.note}>
          <Textarea
            id={fid("note")}
            name="note"
            defaultValue={values.note}
            rows={2}
            maxLength={PAYMENT_NOTE_MAX}
            className="min-h-16"
            aria-invalid={!!errors.note}
            aria-describedby={describedBy(fid("note"), undefined, errors.note)}
          />
        </FormField>
      </PanelBody>
      <PanelFooter>
        <SubmitButton size="lg" pending={pending} pendingLabel={tc("saving")}>
          {t("save")}
        </SubmitButton>
      </PanelFooter>
    </form>
  );
}

const REASONS = ["given", "mistake"] as const;

export function CancelReceipt({
  id,
  number,
  label,
  withText = false,
}: {
  id: string;
  number: string;
  label: string;
  /** On the page of the receipt; in a list it is a small sign. */
  withText?: boolean;
}) {
  const t = useTranslations("payments");
  const [open, setOpen] = useState(false);
  return (
    <>
      {withText ? (
        <Button variant="ghost" className="text-destructive hover:bg-red-50 hover:text-destructive" onClick={() => setOpen(true)}>
          <Ban aria-hidden />
          {t("cancelReceipt")}
        </Button>
      ) : (
        <Button
          variant="ghost"
          size="icon"
          className="text-muted-foreground hover:text-destructive"
          aria-label={t("cancelName", { number })}
          title={t("cancelName", { number })}
          onClick={() => setOpen(true)}
        >
          <Ban aria-hidden />
        </Button>
      )}
      <BottomPanel open={open} onClose={() => setOpen(false)} title={t("cancelName", { number })} description={label}>
        <CancelForm id={id} onDone={() => setOpen(false)} />
      </BottomPanel>
    </>
  );
}

function CancelForm({ id, onDone }: { id: string; onDone: () => void }) {
  const t = useTranslations("payments");
  const tc = useTranslations("common");
  const fid = useFieldIds();
  const { state, formAction, pending, formRef, formKey } = useFormAction(cancelReceiptAction, IDLE, { onSuccess: onDone });
  return (
    <form ref={formRef} key={formKey} action={formAction} className={PANEL_FORM} noValidate>
      <input type="hidden" name="id" value={id} />
      <PanelBody>
        <FormBanner message={state.status === "error" ? state.message : undefined} />
        <p className="text-sm text-muted-foreground">{t("cancelText")}</p>
        <WordsField
          id={fid("reason")}
          name="reason"
          label={t("cancelReason")}
          words={REASONS.map((reason) => t(`cancelReasons.${reason}`))}
          defaultValue={state.values?.reason ?? ""}
          error={state.fieldErrors?.reason}
          maxLength={PAYMENT_NOTE_MAX}
        />
      </PanelBody>
      <PanelFooter>
        <SubmitButton size="lg" pending={pending} pendingLabel={tc("saving")} className="bg-destructive text-white hover:bg-destructive/90">
          {t("cancelSave")}
        </SubmitButton>
      </PanelFooter>
    </form>
  );
}
