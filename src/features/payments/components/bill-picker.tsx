"use client";

import { useState } from "react";
import { ListRestart } from "lucide-react";
import { useTranslations } from "next-intl";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { D, formatMoney, parseAmount, toDec, type Dec } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { Shares, Ticked } from "../allocate";
import type { BillOption } from "../queries";

/** A ticked bill; `text` null = as much as fits, otherwise what was typed for it. */
export type BillPick = { id: string; text: string | null };

/** For allocate.ts. An amount that can't be read counts as "as much as fits"; see badAmount(). */
export const toTicked = (picks: BillPick[] | null): Ticked[] | null =>
  picks && picks.map(({ id, text }) => ({ id, amount: text === null ? null : parseAmount(text) }));

/** A typed amount that can't be read, or is more than the bill has open. */
export const badAmount = ({ text }: BillPick, left: string): "invalidAmount" | "tooMuch" | null => {
  if (text === null || text.trim() === "") return null;
  const amount = parseAmount(text);
  if (!amount) return "invalidAmount";
  return amount.greaterThan(toDec(left)) ? "tooMuch" : null;
};

export const billsJson = (shares: ReadonlyMap<string, Dec>): string =>
  JSON.stringify([...shares].map(([id, amount]) => ({ id, amount: amount.toFixed(2) })));

const SHOWN_AT_FIRST = 8;

/**
 * The open bills with what each gets. Nothing has to be done here: the oldest bill is paid first. A tap on a
 * bill switches to the person's own choice (plans/09-payments.md, default 3).
 */
export function BillPicker({
  fid,
  bills,
  picks,
  shares: { shares },
  onChange,
}: {
  fid: (name: string) => string;
  bills: BillOption[];
  /** null = the oldest first. */
  picks: BillPick[] | null;
  shares: Shares;
  onChange: (picks: BillPick[] | null) => void;
}) {
  const t = useTranslations("payments");
  const te = useTranslations("errors");
  const [all, setAll] = useState(false);
  // The keyboard opens only for the field that was asked for.
  const [opened, setOpened] = useState<string | null>(null);
  const isTicked = (id: string) => (picks ? picks.some((pick) => pick.id === id) : shares.has(id));
  const shown = all ? bills : bills.filter(({ id }, index) => index < SHOWN_AT_FIRST || isTicked(id));

  const toggle = (id: string) => {
    const now = picks ?? bills.filter((bill) => shares.has(bill.id)).map((bill) => ({ id: bill.id, text: null }));
    onChange(now.some((pick) => pick.id === id) ? now.filter((pick) => pick.id !== id) : [...now, { id, text: null }]);
  };
  const type = (id: string, text: string | null) => {
    const now = picks ?? bills.filter((bill) => shares.has(bill.id)).map((bill) => ({ id: bill.id, text: null }));
    onChange(now.map((pick) => (pick.id === id ? { id, text } : pick)));
  };

  return (
    <div className="grid gap-2">
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <p className="text-sm text-muted-foreground">{t(picks ? "ownChoice" : "oldestFirst")}</p>
        {picks && (
          <Button type="button" variant="ghost" className="-mr-2 px-2" onClick={() => onChange(null)}>
            <ListRestart aria-hidden />
            {t("backToOldest")}
          </Button>
        )}
      </div>
      <ul className="divide-y rounded-lg border bg-card" aria-label={t("openBills")}>
        {shown.map((bill) => {
          const ticked = isTicked(bill.id);
          const share = shares.get(bill.id) ?? new D(0);
          const left = toDec(bill.left).minus(share);
          const pick = picks?.find(({ id }) => id === bill.id);
          const problem = pick && badAmount(pick, bill.left);
          const inputId = fid(`bill-${bill.id}`);
          return (
            <li key={bill.id} className={cn("grid gap-2 px-3 py-2.5 transition-colors", ticked && "bg-secondary/50")}>
              <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-md has-focus-visible:ring-3 has-focus-visible:ring-ring/50">
                <input type="checkbox" checked={ticked} onChange={() => toggle(bill.id)} className="mt-0.5 size-5 shrink-0 accent-primary outline-none" />
                <span className="grid min-w-0 flex-1 gap-0.5">
                  <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <span className="font-medium wrap-anywhere">{bill.number}</span>
                    <span className="tabular-nums">{formatMoney(bill.left)}</span>
                  </span>
                  <span className="flex flex-wrap gap-x-2 text-sm text-muted-foreground tabular-nums">
                    <span>{bill.date}</span>
                    {bill.isOldBill && <span>{t("oldBill")}</span>}
                    {bill.daysOverdue > 0 && <span className="text-red-700">{t("daysOverdue", { days: bill.daysOverdue })}</span>}
                  </span>
                  {!share.isZero() && !problem && (
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium tabular-nums">
                      {left.isZero() ? (
                        <StatusBadge tone="green">{t("billClosed")}</StatusBadge>
                      ) : (
                        <span>{t("billPart", { amount: formatMoney(share), left: formatMoney(left) })}</span>
                      )}
                    </span>
                  )}
                </span>
              </label>
              {pick &&
                (pick.text === null ? (
                  <Button
                    type="button"
                    variant="ghost"
                    className="ml-6 justify-self-start px-2 text-sm"
                    onClick={() => {
                      setOpened(bill.id);
                      type(bill.id, share.isZero() ? "" : share.toFixed(2));
                    }}
                  >
                    {t("otherAmount")}
                  </Button>
                ) : (
                  <div className="ml-8 grid gap-1.5">
                    <label htmlFor={inputId} className="text-sm font-medium">
                      {t("onThisBill")}
                    </label>
                    <Input
                      id={inputId}
                      value={pick.text}
                      onChange={(event) => type(bill.id, event.target.value)}
                      autoFocus={opened === bill.id}
                      inputMode="decimal"
                      maxLength={18}
                      autoComplete="off"
                      className="tabular-nums"
                      aria-invalid={!!problem}
                      aria-describedby={problem ? `${inputId}-error` : undefined}
                    />
                    {problem && (
                      <p id={`${inputId}-error`} role="alert" className="text-sm text-destructive">
                        {problem === "tooMuch" ? t("moreThanBill", { amount: formatMoney(bill.left) }) : te(problem)}
                      </p>
                    )}
                  </div>
                ))}
            </li>
          );
        })}
      </ul>
      {shown.length < bills.length && (
        <Button type="button" variant="ghost" className="justify-self-start px-2" onClick={() => setAll(true)}>
          {t("showAllBills", { count: bills.length })}
        </Button>
      )}
    </div>
  );
}
