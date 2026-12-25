"use client";

import { useState } from "react";
import { ListChecks, WalletCards } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { BottomPanel, PANEL_FORM, PanelBody, PanelFooter } from "@/components/shared/bottom-panel";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { FormBanner } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { useFieldIds, useFormAction } from "@/components/shared/use-form";
import { useUrlPanel } from "@/components/shared/use-url-panel";
import { Button } from "@/components/ui/button";
import { IDLE } from "@/lib/forms";
import { formatMoney, toDec } from "@/lib/money";
import { chooseBillsAction, spendAdvanceAction } from "../actions";
import { shareOut, ticksFrom } from "../allocate";
import type { BillOption } from "../queries";
import { badAmount, BillPicker, billsJson, toTicked, type BillPick } from "./bill-picker";

type Choice = {
  id: string;
  /** The receipt as it is on the screen. */
  stamp: string;
  /** "RCT-2627-0004 · Sakthi Sports Wear" */
  label: string;
  /** What there is to put on bills: money, TDS and discount. */
  toUse: string;
  /** TDS and discount: at least this much has to be on bills. */
  deducted: string;
  bills: BillOption[];
  now: { id: string; amount: string }[];
};

/** Which bills a receipt pays, at `?bills=1`. */
export function ChooseBills({ free, ...choice }: Choice & { /** There is money on it that no bill has. */ free: boolean }) {
  const t = useTranslations("payments");
  const panel = useUrlPanel("bills");
  return (
    <>
      <Button variant={free ? "default" : "outline"} onClick={panel.show}>
        <ListChecks aria-hidden />
        {t(free ? "useOnBills" : "chooseBills")}
      </Button>
      <BottomPanel open={panel.open} onClose={panel.close} title={t("chooseBills")} description={choice.label}>
        <ChooseForm key={choice.stamp} {...choice} onDone={panel.close} />
      </BottomPanel>
    </>
  );
}

function ChooseForm({ id, stamp, toUse, deducted, bills, now, onDone }: Choice & { onDone: () => void }) {
  const t = useTranslations("payments");
  const tc = useTranslations("common");
  const fid = useFieldIds();
  const { state, formAction, pending, formRef, formKey } = useFormAction(chooseBillsAction, IDLE, { onSuccess: onDone });
  // What it pays now; without anything the oldest bills are offered.
  const [picks, setPicks] = useState<BillPick[] | null>(() =>
    now.length === 0 ? null : ticksFrom(toUse, bills, now).map(({ id: bill, amount }) => ({ id: bill, text: amount?.toFixed(2) ?? null })),
  );
  const result = shareOut(toUse, bills, toTicked(picks));
  const typedTooMuch = result.over.isNegative();
  const tooLittle = !typedTooMuch && result.over.greaterThan(toDec(toUse).minus(deducted));
  const wrong = picks?.some((one) => badAmount(one, bills.find((bill) => bill.id === one.id)?.left ?? "0")) ?? false;
  return (
    <form ref={formRef} key={formKey} action={formAction} className={PANEL_FORM} noValidate>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="stamp" value={stamp} />
      <input type="hidden" name="bills" value={billsJson(result.shares)} />
      <PanelBody>
        <FormBanner message={state.status === "error" ? state.message : undefined} />
        <p className="text-lg font-semibold tabular-nums">{t("toShare", { amount: formatMoney(toUse) })}</p>
        <BillPicker fid={fid} bills={bills} picks={picks} shares={result} onChange={setPicks} />
        <div aria-live="polite" className="empty:hidden">
          {typedTooMuch ? (
            <p className="text-sm text-destructive">{t("typedTooMuch", { amount: formatMoney(result.over.abs()) })}</p>
          ) : tooLittle ? (
            <p className="text-sm text-destructive">{t("problems.deductionWithoutBill")}</p>
          ) : (
            !result.over.isZero() && (
              <p className="rounded-lg bg-secondary px-3 py-2.5 text-sm text-secondary-foreground tabular-nums">
                {t("staysAdvance", { amount: formatMoney(result.over) })}
              </p>
            )
          )}
        </div>
      </PanelBody>
      <PanelFooter>
        <SubmitButton size="lg" pending={pending} pendingLabel={tc("saving")} disabled={wrong || typedTooMuch || tooLittle}>
          {tc("save")}
        </SubmitButton>
      </PanelFooter>
    </form>
  );
}

/** All free money of a customer on their open bills, the oldest first. */
export function UseAdvance({ customerId, amount }: { customerId: string; amount: string }) {
  const t = useTranslations("payments");
  const tc = useTranslations("common");
  return (
    <ConfirmDialog
      triggerLabel={t("useOnBills")}
      triggerIcon={<WalletCards aria-hidden />}
      title={t("useTitle")}
      description={t("useText", { amount: formatMoney(amount) })}
      confirmLabel={t("useOnBills")}
      cancelLabel={tc("cancel")}
      onConfirm={async () => {
        const result = await spendAdvanceAction(customerId);
        if (result.status === "success") toast.success(result.message);
        else toast.error(result.message);
      }}
    />
  );
}
