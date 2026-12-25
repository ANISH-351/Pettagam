"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  Ban,
  CheckCheck,
  CircleCheckBig,
  ClipboardCheck,
  Hammer,
  Loader2,
  type LucideIcon,
  PackageCheck,
  Pencil,
  RotateCcw,
  Shuffle,
  Truck,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { BottomPanel, PANEL_FORM, PanelBody, PanelFooter } from "@/components/shared/bottom-panel";
import { FormBanner } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { useFieldIds, useFormAction } from "@/components/shared/use-form";
import { WordsField } from "@/components/shared/words-field";
import { Button, buttonVariants } from "@/components/ui/button";
import type { OrderStatus } from "@/generated/prisma/enums";
import { IDLE, type FormState } from "@/lib/forms";
import { cancelOrderAction, checkRatesAction, moveOrderAction, reopenOrderAction } from "../actions";
import { CANCEL_REASON_MAX } from "../schemas";
import { isOpen, nextStep, otherSteps, type OrderStep } from "../status";

const ICONS: Record<OrderStep, LucideIcon> = {
  CONFIRMED: ClipboardCheck,
  IN_PROGRESS: Hammer,
  READY: PackageCheck,
  DISPATCHED: Truck,
  COMPLETED: CircleCheckBig,
};

function StepIcon({ step, busy }: { step: OrderStep; busy: boolean }) {
  const Icon = ICONS[step];
  return busy ? <Loader2 className="animate-spin" aria-hidden /> : <Icon aria-hidden />;
}

function show(result: FormState): void {
  if (result.status === "success") toast.success(result.message);
  else toast.error(result.message);
}

/** The next step as the main button; the others, changing and cancelling beside it. */
export function OrderActions({
  id,
  status,
  label,
  canCancel,
  cancelNotes,
}: {
  id: string;
  status: OrderStatus;
  /** "SO-2627-0001 · Sakthi Sports Wear" */
  label: string;
  canCancel: boolean;
  /** What cancelling means for its advance and its quotation. */
  cancelNotes: string[];
}) {
  const t = useTranslations("orders");
  const [pending, startTransition] = useTransition();
  const [tapped, setTapped] = useState<string | null>(null);
  const [panel, setPanel] = useState<"other" | "cancel" | null>(null);
  const next = nextStep(status);
  const others = otherSteps(status);

  const move = (to: OrderStep) => {
    setTapped(to);
    startTransition(async () => {
      show(await moveOrderAction({ id, from: status, to }));
      setPanel(null);
    });
  };

  return (
    <div className="flex flex-wrap gap-2 *:grow sm:*:grow-0">
      {next && (
        <Button size="lg" className="basis-full sm:basis-auto" disabled={pending} onClick={() => move(next)}>
          <StepIcon step={next} busy={pending && tapped === next} />
          {t(`moveTo.${next}`)}
        </Button>
      )}
      <Button variant="outline" disabled={pending} onClick={() => setPanel("other")}>
        <Shuffle aria-hidden />
        {t("otherStep")}
      </Button>
      {isOpen(status) && (
        <Link href={`/orders/${id}/edit`} className={buttonVariants({ variant: "outline" })}>
          <Pencil aria-hidden />
          {t("edit")}
        </Link>
      )}
      {canCancel && (
        <Button
          variant="ghost"
          disabled={pending}
          className="text-destructive hover:bg-red-50 hover:text-destructive"
          onClick={() => setPanel("cancel")}
        >
          <Ban aria-hidden />
          {t("cancel")}
        </Button>
      )}

      <BottomPanel open={panel === "other"} onClose={() => setPanel(null)} title={t("otherStepTitle")} description={label}>
        <PanelBody>
          <div className="grid gap-2">
            {others.map((step) => (
              <Button key={step} variant="outline" size="lg" className="justify-start" disabled={pending} onClick={() => move(step)}>
                <StepIcon step={step} busy={pending && tapped === step} />
                {t(`states.${step}`)}
              </Button>
            ))}
          </div>
        </PanelBody>
      </BottomPanel>
      <BottomPanel open={panel === "cancel"} onClose={() => setPanel(null)} title={t("cancelTitle")} description={label}>
        <CancelForm id={id} from={status} notes={cancelNotes} onDone={() => setPanel(null)} />
      </BottomPanel>
    </div>
  );
}

const REASONS = ["buyer", "time", "mistake"] as const;

function CancelForm({ id, from, notes, onDone }: { id: string; from: OrderStatus; notes: string[]; onDone: () => void }) {
  const t = useTranslations("orders");
  const tc = useTranslations("common");
  const fid = useFieldIds();
  const { state, formAction, pending, formRef, formKey } = useFormAction(cancelOrderAction, IDLE, { onSuccess: onDone });
  return (
    <form ref={formRef} key={formKey} action={formAction} className={PANEL_FORM} noValidate>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="from" value={from} />
      <PanelBody>
        <FormBanner message={state.status === "error" ? state.message : undefined} />
        <p className="text-sm text-muted-foreground">{t("cancelText")}</p>
        {notes.map((note) => (
          <p key={note} className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950 ring-1 ring-amber-600/30">
            {note}
          </p>
        ))}
        <WordsField
          id={fid("reason")}
          name="reason"
          label={t("cancelReason")}
          words={REASONS.map((reason) => t(`cancelReasons.${reason}`))}
          defaultValue={state.values?.reason ?? ""}
          error={state.fieldErrors?.reason}
          maxLength={CANCEL_REASON_MAX}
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

/** Owner: a cancelled order goes back to the step it was at. */
export function ReopenOrderButton({ id }: { id: string }) {
  const t = useTranslations("orders");
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="outline"
      className="justify-self-start"
      disabled={pending}
      aria-busy={pending}
      onClick={() => startTransition(async () => show(await reopenOrderAction(id)))}
    >
      {pending ? <Loader2 className="animate-spin" aria-hidden /> : <RotateCcw aria-hidden />}
      {t("openAgain")}
    </Button>
  );
}

/** Owner: the rates of an order the Supervisor wrote are right as they are. */
export function RatesRightButton({ id, stamp }: { id: string; stamp: string }) {
  const t = useTranslations("orders");
  const [pending, startTransition] = useTransition();
  return (
    <Button
      disabled={pending}
      aria-busy={pending}
      onClick={() => startTransition(async () => show(await checkRatesAction({ id, stamp })))}
    >
      {pending ? <Loader2 className="animate-spin" aria-hidden /> : <CheckCheck aria-hidden />}
      {t("ratesRight")}
    </Button>
  );
}
