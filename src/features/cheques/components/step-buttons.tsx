"use client";

import { useState } from "react";
import { Check, Landmark, Undo2, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { BottomPanel, PANEL_FORM, PanelBody, PanelFooter } from "@/components/shared/bottom-panel";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { FormBanner, FormField, describedBy } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { useFieldIds, useFormAction } from "@/components/shared/use-form";
import { WordsField } from "@/components/shared/words-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { IDLE } from "@/lib/forms";
import { chequeStepAction, takeBackChequeAction } from "../actions";
import { BOUNCE_REASON_MAX } from "../schemas";
import type { ChequeStep } from "../steps";

/** A step that is possible now, with the days it can have happened on ("YYYY-MM-DD"). */
export type StepOption = { step: ChequeStep; from: string; to: string };

type Props = {
  /** The receipt the cheque belongs to. */
  id: string;
  /** Where the cheque stands on this screen. */
  status: string;
  number: string;
  /** "₹18,300.00 · Velan Stores" */
  label: string;
  options: StepOption[];
};

const ICONS = { deposit: Landmark, clear: Check, bounce: X };
const REASONS = ["money", "signature", "stopped", "closed"] as const;

/** Deposited, cleared, bounced: each one button, and a panel that asks for the day. */
export function StepButtons({ options, inList = false, className, ...cheque }: Props & { inList?: boolean; className?: string }) {
  const t = useTranslations("cheques");
  // The panel keeps what it was opened for while it closes: by then the list may have moved on.
  const [shown, setShown] = useState<StepOption | null>(null);
  const [open, setOpen] = useState(false);
  const again = cheque.status === "BOUNCED";
  const key = (step: ChequeStep) => (step === "deposit" && again ? "again" : step);
  return (
    <>
      {options.map((option) => {
        const Icon = ICONS[option.step];
        const name = t(`steps.${key(option.step)}`);
        return (
          <Button
            key={option.step}
            variant={option.step === "bounce" || inList ? "outline" : "default"}
            className={className}
            aria-label={inList ? t("stepName", { step: name, number: cheque.number }) : undefined}
            onClick={() => {
              setShown(option);
              setOpen(true);
            }}
          >
            <Icon aria-hidden />
            {name}
          </Button>
        );
      })}
      <BottomPanel
        open={open}
        onClose={() => setOpen(false)}
        title={shown ? t(`panel.${key(shown.step)}`) : ""}
        description={`${t("cheque")} ${cheque.number} · ${cheque.label}`}
      >
        {shown && <StepForm {...cheque} option={shown} name={key(shown.step)} onDone={() => setOpen(false)} />}
      </BottomPanel>
    </>
  );
}

function StepForm({
  id,
  status,
  option: { step, from, to },
  name,
  onDone,
}: Pick<Props, "id" | "status"> & { option: StepOption; name: ChequeStep | "again"; onDone: () => void }) {
  const t = useTranslations("cheques");
  const tc = useTranslations("common");
  const fid = useFieldIds();
  const { state, formAction, pending, formRef, formKey } = useFormAction(chequeStepAction, IDLE, { onSuccess: onDone });
  const errors = state.fieldErrors ?? {};
  return (
    <form ref={formRef} key={formKey} action={formAction} className={PANEL_FORM} noValidate>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="from" value={status} />
      <input type="hidden" name="step" value={step} />
      <PanelBody>
        <FormBanner message={state.status === "error" ? state.message : undefined} />
        <p className="text-sm text-muted-foreground">{t(`text.${name}`)}</p>
        <FormField id={fid("date")} label={t("day")} error={errors.date}>
          <Input
            id={fid("date")}
            type="date"
            name="date"
            defaultValue={state.values?.date ?? to}
            min={from}
            max={to}
            aria-invalid={!!errors.date}
            aria-describedby={describedBy(fid("date"), undefined, errors.date)}
          />
        </FormField>
        {step === "bounce" && (
          <WordsField
            id={fid("reason")}
            name="reason"
            label={t("reason")}
            words={REASONS.map((reason) => t(`reasons.${reason}`))}
            defaultValue={state.values?.reason ?? ""}
            error={errors.reason}
            maxLength={BOUNCE_REASON_MAX}
          />
        )}
      </PanelBody>
      <PanelFooter>
        <SubmitButton
          size="lg"
          pending={pending}
          pendingLabel={tc("saving")}
          className={step === "bounce" ? "bg-destructive text-white hover:bg-destructive/90" : undefined}
        >
          {t(`save.${name}`)}
        </SubmitButton>
      </PanelFooter>
    </form>
  );
}

/** For a wrong tap: the cheque goes back to where it was before (default 10). */
export function TakeBack({ id, status }: Pick<Props, "id" | "status">) {
  const t = useTranslations("cheques");
  const tc = useTranslations("common");
  return (
    <ConfirmDialog
      triggerLabel={t("takeBack")}
      triggerIcon={<Undo2 aria-hidden />}
      title={t("takeBackTitle")}
      description={t("takeBackText")}
      confirmLabel={t("takeBack")}
      cancelLabel={tc("cancel")}
      onConfirm={async () => {
        const result = await takeBackChequeAction(id, status);
        if (result.status === "success") toast.success(result.message);
        else toast.error(result.message);
      }}
    />
  );
}
