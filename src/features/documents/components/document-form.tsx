"use client";

import { startTransition, useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { MoneyText } from "@/components/shared/text-formats";
import { useUrlPanel } from "@/components/shared/use-url-panel";
import type { FormState } from "@/lib/forms";
import { cleanGstin, isValidGstin } from "@/lib/gstin";
import type { MoneyValue } from "@/lib/money";
import { isStateCode } from "@/lib/states";
import { cn } from "@/lib/utils";
import { lastRatesAction } from "../actions";
import { documentTotals, readableLine, type LineValues } from "../lines";
import type { DocCustomer, DocItem, LastRate } from "../queries";
import { docTax } from "../tax";
import type { NewCustomerValues } from "./customer-picker";
import { lineFieldId, newLine, type LineDraft } from "./line-editor";

// What the forms of a quotation, an order and an invoice have in common.

/**
 * Next keeps this screen alive in the background, with everything typed in it. That is good while
 * someone looks something up, but a form that was saved, or left on purpose, has to start fresh. And
 * while nothing was typed yet, it takes over what the server sends: today's date, a colleague's change.
 * `latest.stamp` changes whenever the start does; the form gets `key`.
 */
export function useFreshStart<S extends { stamp: string }>(latest: S) {
  const [start, setStart] = useState(latest);
  const [round, setRound] = useState(0);
  const [phase, setPhase] = useState<"clean" | "dirty" | "finished">("clean");
  if (phase === "clean" && start.stamp !== latest.stamp) setStart(latest);

  const over = useRef(false);
  useEffect(
    () => () => {
      // The screen is being hidden.
      if (!over.current) return;
      over.current = false;
      setPhase("clean");
      setRound((count) => count + 1);
    },
    [],
  );
  const onTouched = useCallback(() => setPhase((now) => (now === "clean" ? "dirty" : now)), []);
  const onFinished = useCallback(() => {
    over.current = true;
    setPhase("finished");
  }, []);
  const onLeave = useCallback(() => {
    over.current = true;
  }, []);

  return {
    key: `${start.stamp}:${round}`,
    form: { start, dirty: phase === "dirty", finished: phase === "finished", onTouched, onFinished, onLeave },
  };
}

export type FreshForm<S> = {
  start: S;
  dirty: boolean;
  finished: boolean;
  onTouched: () => void;
  onFinished: () => void;
  onLeave: () => void;
};

/** The customer and the lines a form starts with. */
export type PartsStart = {
  customer: DocCustomer | null;
  /** Someone from an enquiry who isn't a customer yet. */
  added: NewCustomerValues | null;
  lines: LineDraft[];
  /** By item: what this customer was last given. */
  rates: Record<string, LastRate>;
};

export type FormCompany = { stateCode: string; withGst: boolean; roundOffTotals: boolean };

/** Customer, lines, last rates and totals of the document that is being written. */
export function useDocumentParts({
  start,
  company,
  prices = true,
  fid,
  onTouched,
  onPicked,
  lineFor,
  adjust,
}: {
  start: PartsStart;
  company: FormCompany;
  /** false for the Supervisor: no last rates are asked for. */
  prices?: boolean;
  fid: (name: string) => string;
  onTouched: () => void;
  /** Another customer was picked, or none. */
  onPicked?: (customer: DocCustomer | null) => void;
  /** A line for this item that isn't an empty one: what is left of it on the order. */
  lineFor?: (item: DocItem, lines: LineDraft[]) => LineDraft | undefined;
  /** What follows from a change, like the share of a discount. Must keep its identity between renders. */
  adjust?: (before: LineDraft[], after: LineDraft[]) => LineDraft[];
}) {
  const t = useTranslations("documents");
  const ts = useTranslations("states");
  const [customer, setCustomer] = useState(start.customer);
  const [added, setAdded] = useState(start.added);
  const [lines, setLines] = useState(start.lines);
  const [rates, setRates] = useState(start.rates);

  // ── Customer ──
  const wantedRates = useRef(start.customer?.id);
  const pickCustomer = (next: DocCustomer | null) => {
    onTouched();
    setCustomer(next);
    setAdded(null);
    setRates({});
    onPicked?.(next);
    wantedRates.current = next?.id;
    if (!next || !prices) return;
    startTransition(async () => {
      try {
        const found = await lastRatesAction(next.id);
        if (wantedRates.current !== next.id) return; // someone else was picked meanwhile
        setRates(found);
        // An item without a rate in the Items list takes the last one, also when it was added first.
        setLines((now) =>
          now.map((line) =>
            line.rate === "" && line.item.rate === null && found[line.itemId]
              ? { ...line, ...pickRate(newLine(line.item, found[line.itemId])) }
              : line,
          ),
        );
      } catch {
        // No connection: the form works without the last rates.
      }
    });
  };
  const changeAdded = (next: NewCustomerValues | null) => {
    onTouched();
    setAdded((now) => (next && !now ? { ...next, stateCode: company.stateCode } : next));
  };

  // ── Items ──
  const picker = useUrlPanel("item");
  const lastAdded = useRef<string | null>(null);
  const changeLines = useCallback(
    (change: (now: LineDraft[]) => LineDraft[]) => {
      onTouched();
      setLines((now) => (adjust ? adjust(now, change(now)) : change(now)));
    },
    [adjust, onTouched],
  );
  const addItem = (item: DocItem) => {
    const line = lineFor?.(item, lines) ?? newLine(item, rates[item.id]);
    lastAdded.current = line.key;
    changeLines((now) => [...now, line]);
  };
  const afterPicking = () => {
    const key = lastAdded.current;
    lastAdded.current = null;
    return document.getElementById(key ? lineFieldId(fid, key, "qty") : fid("addItem"));
  };

  // ── Totals, worked out again by the server when saving ──
  const typedGstin = cleanGstin(added?.gstin ?? "");
  const taxedAs = customer ?? (added && { stateCode: added.stateCode, gstin: isValidGstin(typedGstin) ? typedGstin : null });
  const tax = docTax(taxedAs, company);
  const result = documentTotals(lines.map(readableLine), tax);
  const place = isStateCode(tax.placeOfSupply) ? ts(tax.placeOfSupply) : tax.placeOfSupply;
  const taxNote = !tax.withGst ? t("noGst") : t(tax.taxType === "INTRA_STATE" ? "intra" : "inter", { state: place });

  return {
    customer,
    added,
    lines,
    rates,
    pickCustomer,
    changeAdded,
    changeLines,
    picker: { open: picker.open, onClose: picker.close, onPick: addItem, returnFocus: afterPicking },
    openPicker: picker.show,
    tax,
    result,
    taxNote,
    /** For the hidden `lines` field. Only what the server needs; the item itself is read again there. */
    json: JSON.stringify(lines.map(lineValues)),
  };
}

const lineValues = ({ key, itemId, description, qty, rate, discountType, discountValue, gstRate }: LineDraft): LineValues => ({
  key,
  itemId,
  description,
  qty,
  rate,
  discountType,
  discountValue,
  gstRate,
});

const pickRate = ({ rate, discountType, discountValue }: LineDraft) => ({ rate, discountType, discountValue });

/** Enter goes to the next field, as in a spreadsheet: with many lines, saving halfway would be a surprise. */
export function nextOnEnter(event: React.KeyboardEvent<HTMLFormElement>) {
  if (event.key !== "Enter" || event.nativeEvent.isComposing || !(event.target instanceof HTMLInputElement)) return;
  event.preventDefault();
  const fields = [...event.currentTarget.querySelectorAll<HTMLElement>("input:not([type=hidden]), select, textarea")];
  fields[fields.indexOf(event.target) + 1]?.focus();
}

/**
 * Sends the form by hand, not through action={…}: React would empty the fields after every answer.
 * `onSend` gets the data with the button that was pressed.
 */
export function sendByHand(
  event: React.FormEvent<HTMLFormElement>,
  formAction: (data: FormData) => void,
  onSend?: (data: FormData) => void,
) {
  event.preventDefault();
  const button = (event.nativeEvent as SubmitEvent).submitter;
  const data = new FormData(event.currentTarget, button);
  onSend?.(data);
  startTransition(() => formAction(data));
}

/** The total and the save buttons, in view while typing: above the bottom bar on phones, at the edge from 1024 px. */
export function SaveBar({
  total,
  note,
  children,
}: {
  total?: MoneyValue;
  /** A line under the total. */
  note?: React.ReactNode;
  children: React.ReactNode;
}) {
  const t = useTranslations("documents");
  return (
    <div
      className={cn(
        "sticky bottom-[calc(4rem+env(safe-area-inset-bottom)+1px)] z-20 -mx-4 grid gap-2 border-t bg-card px-4 py-2.5 shadow-[0_-4px_12px_rgb(0_0_0/0.06)] sm:-mx-6 sm:flex sm:items-center sm:px-6 lg:bottom-0 lg:mx-0 lg:rounded-t-xl lg:border-x",
        total === undefined ? "sm:justify-end" : "sm:justify-between",
      )}
    >
      {total !== undefined && (
        <div>
          <p className="flex items-baseline justify-between gap-3 sm:justify-start" aria-live="off">
            <span className="text-sm text-muted-foreground">{t("total")}</span>
            <span className="text-lg font-semibold">
              <MoneyText value={total} />
            </span>
          </p>
          {note && <p className="text-sm text-muted-foreground tabular-nums">{note}</p>}
        </div>
      )}
      {children}
    </div>
  );
}

/** Errors of the last answer, by field. */
export const errorsOf = (state: FormState<unknown>): Record<string, string> => state.fieldErrors ?? NO_ERRORS;
const NO_ERRORS: Record<string, string> = {};
