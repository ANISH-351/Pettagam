"use client";

import { useState } from "react";
import { TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { FormField, describedBy } from "@/components/shared/form-field";
import { Input } from "@/components/ui/input";
import { formatMoney } from "@/lib/money";
import type { ChequeHints } from "../queries";
import { BANK_MAX, type ChequeValues } from "../schemas";

/** Number, bank and date of a cheque, in the form of a payment and of an advance (plans/10-cheques.md, defaults 1 to 7). */
export function ChequeFields({
  fid,
  values,
  errors,
  hints,
  banks,
  lastDate,
}: {
  fid: (name: string) => string;
  values: Partial<ChequeValues>;
  errors: Record<string, string>;
  /** About this customer; null while they aren't known yet. */
  hints: ChequeHints | null;
  /** Typed before, for anybody. */
  banks: string[];
  /** "YYYY-MM-DD": no cheque is dated later than this. */
  lastDate: string;
}) {
  const t = useTranslations("cheques");
  // Until somebody types, it is the bank of this customer's last cheque.
  const [bank, setBank] = useState<string | null>(values.bankName || null);
  const [number, setNumber] = useState(values.chequeNumber ?? "");
  const [date, setDate] = useState(values.chequeDate ?? "");
  const hint = t("numberHint");
  return (
    <div className="grid grid-cols-1 gap-4">
      {hints?.bounced && (
        <p className="flex gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-950 ring-1 ring-amber-600/30">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-700" aria-hidden />
          <span className="min-w-0 wrap-anywhere">
            {t("bouncedBefore", { ...hints.bounced, amount: formatMoney(hints.bounced.amount) })}
          </span>
        </p>
      )}
      <div className="flex flex-wrap gap-4 *:flex-1 *:basis-36">
        <FormField id={fid("chequeNumber")} label={t("number")} hint={hint} error={errors.chequeNumber}>
          <Input
            id={fid("chequeNumber")}
            name="chequeNumber"
            value={number}
            onChange={(event) => setNumber(event.target.value)}
            inputMode="numeric"
            maxLength={10}
            autoComplete="off"
            className="tabular-nums"
            aria-invalid={!!errors.chequeNumber}
            aria-describedby={describedBy(fid("chequeNumber"), hint, errors.chequeNumber)}
          />
        </FormField>
        <FormField id={fid("chequeDate")} label={t("chequeDate")} error={errors.chequeDate}>
          <Input
            id={fid("chequeDate")}
            type="date"
            name="chequeDate"
            value={date}
            onChange={(event) => setDate(event.target.value)}
            max={lastDate}
            aria-invalid={!!errors.chequeDate}
            aria-describedby={describedBy(fid("chequeDate"), undefined, errors.chequeDate)}
          />
        </FormField>
      </div>
      <FormField id={fid("bankName")} label={t("bank")} error={errors.bankName}>
        <Input
          id={fid("bankName")}
          name="bankName"
          value={bank ?? hints?.bank ?? ""}
          onChange={(event) => setBank(event.target.value)}
          list={banks.length > 0 ? fid("banks") : undefined}
          maxLength={BANK_MAX}
          autoComplete="off"
          aria-invalid={!!errors.bankName}
          aria-describedby={describedBy(fid("bankName"), undefined, errors.bankName)}
        />
      </FormField>
      {banks.length > 0 && (
        <datalist id={fid("banks")}>
          {banks.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
      )}
    </div>
  );
}
