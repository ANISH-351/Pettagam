"use client";

import { memo, useState } from "react";
import { Info, PackageSearch, Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { moreThanOrdered, openQty, type Ordered } from "@/features/invoices/from-order";
import type { DiscountType } from "@/generated/prisma/enums";
import { expectedGarmentRate, GST_RATES, type LineResult } from "@/lib/gst";
import { formatMoney, parseAmount, toDec } from "@/lib/money";
import { formatQty, readQty } from "@/lib/quantity";
import { isWholeUnit } from "@/lib/units";
import { cn } from "@/lib/utils";
import {
  DISCOUNT_TYPES,
  discountText,
  LINE_TEXT_MAX,
  lineErrorKey,
  MAX_LINES,
  netRate,
  readableLine,
  type LineValues,
} from "../lines";
import type { DocItem, LastRate } from "../queries";

/** A line in the form: what is typed, and the item it is about. */
export type LineDraft = LineValues & { item: DocItem };

let lastKey = 0;
/** Unique in the browser; saved lines get theirs ("s1", "s2" …) from the server. */
const newKey = () => `n${++lastKey}`;

/** A new line starts with the rate from the Items list; without one, with the last rate this customer got. */
export function newLine(item: DocItem, last: LastRate | undefined): LineDraft {
  const useLast = item.rate === null && last !== undefined;
  return {
    key: newKey(),
    itemId: item.id,
    item,
    description: item.description ?? "",
    qty: "",
    rate: useLast ? last.rate : (item.rate ?? ""),
    discountType: (useLast && last.discountType) || "PERCENT",
    discountValue: (useLast && last.discountValue) || "",
    gstRate: item.gstRate,
  };
}

export const lineFieldId = (fid: (name: string) => string, key: string, field: keyof LineValues) => fid(`line-${key}-${field}`);

// At 1280 px a line is a table row; below that a card, with two fields side by side on phones.
const ROW = "xl:grid-cols-[minmax(0,1fr)_6rem_7.5rem_9.5rem_5.5rem_7.5rem_2.75rem]";
// Without prices only the item and the quantity are left.
const PLAIN_ROW = "sm:grid-cols-[minmax(0,1fr)_9rem_2.75rem] sm:items-start";

export function LineEditor({
  fid,
  lines,
  results,
  rates,
  ordered,
  withGst,
  prices = true,
  errors,
  onChange,
  onAdd,
}: {
  fid: (name: string) => string;
  lines: LineDraft[];
  /** The amounts of each line, in the same order. */
  results: LineResult[];
  /** By item: what this customer was last given. */
  rates: Record<string, LastRate>;
  /** On an invoice from an order, by key of the line: what was ordered and what is billed. */
  ordered?: Record<string, Ordered>;
  withGst: boolean;
  /** false for the Supervisor: no rates, discounts, GST or amounts. */
  prices?: boolean;
  errors: Record<string, string>;
  /** Must keep its identity between renders, so only the line that changed is drawn again. */
  onChange: (change: (lines: LineDraft[]) => LineDraft[]) => void;
  onAdd: () => void;
}) {
  const t = useTranslations("documents");
  const full = lines.length >= MAX_LINES;

  return (
    <section className="rounded-xl bg-card ring-1 ring-foreground/10">
      <h2 className="border-b px-4 py-3 font-semibold sm:px-5">{t("items")}</h2>
      {lines.length === 0 ? (
        <div className="grid justify-items-center gap-2 px-4 py-8 text-center text-muted-foreground">
          <PackageSearch className="size-8" aria-hidden />
          <p>{t("itemsEmpty")}</p>
        </div>
      ) : (
        <>
          {prices && (
            <div
              className={cn("hidden gap-3 border-b px-5 py-2.5 text-sm font-medium text-muted-foreground xl:grid", ROW)}
              aria-hidden
            >
              <span>{t("item")}</span>
              <span>{t("qty")}</span>
              <span>{t("rate")}</span>
              <span>{t("discount")}</span>
              <span>{withGst && t("gst")}</span>
              <span className="text-right">{t("lineTotal")}</span>
            </div>
          )}
          <ol className="divide-y">
            {lines.map((line, index) => (
              <Line
                key={line.key}
                fid={fid}
                line={line}
                number={index + 1}
                amount={results[index].taxableAmount.toFixed(2)}
                last={rates[line.itemId]}
                ordered={ordered?.[line.key]}
                withGst={withGst}
                prices={prices}
                errors={errors}
                onChange={onChange}
              />
            ))}
          </ol>
        </>
      )}
      <div className="grid justify-items-start gap-2 border-t p-4 sm:px-5">
        <Button
          id={fid("addItem")}
          type="button"
          variant={lines.length === 0 ? "default" : "outline"}
          onClick={onAdd}
          disabled={full}
          data-invalid={!!errors.lines}
        >
          <Plus aria-hidden />
          {t("addItem")}
        </Button>
        {full && <p className="text-sm text-muted-foreground">{t("linesFull", { max: MAX_LINES })}</p>}
        {errors.lines && (
          <p role="alert" className="text-sm text-destructive">
            {errors.lines}
          </p>
        )}
      </div>
    </section>
  );
}

const Line = memo(function Line({
  fid,
  line,
  number,
  amount,
  last,
  ordered,
  withGst,
  prices,
  errors,
  onChange,
}: {
  fid: (name: string) => string;
  line: LineDraft;
  number: number;
  amount: string;
  last: LastRate | undefined;
  ordered: Ordered | undefined;
  withGst: boolean;
  prices: boolean;
  errors: Record<string, string>;
  onChange: (change: (lines: LineDraft[]) => LineDraft[]) => void;
}) {
  const t = useTranslations("documents");
  const ti = useTranslations("items");
  const tu = useTranslations("units");
  const { key, item } = line;
  const unit = tu(item.unit);
  const [describing, setDescribing] = useState(line.description !== "");

  const set = (values: Partial<LineValues>) =>
    onChange((lines) => lines.map((other) => (other.key === key ? { ...other, ...values } : other)));
  const remove = () => {
    onChange((lines) => lines.filter((other) => other.key !== key));
    toast(t("removed", { name: item.name }), {
      action: {
        label: t("undo"),
        onClick: () => onChange((lines) => [...lines.slice(0, number - 1), line, ...lines.slice(number - 1)]),
      },
    });
  };
  const field = (name: keyof LineValues) => {
    const id = lineFieldId(fid, key, name);
    const error = errors[lineErrorKey(key, name)];
    return { id, "aria-invalid": !!error, "aria-describedby": error ? `${id}-error` : undefined };
  };
  const error = (name: keyof LineValues) => errors[lineErrorKey(key, name)];

  const counted = readableLine(line);
  const lastIsUsed =
    last !== undefined &&
    parseAmount(line.rate)?.equals(last.rate) === true &&
    (discountText(counted.discountType, counted.discountValue) ?? "") === (discountText(last.discountType, last.discountValue) ?? "");
  const lastText = last && [formatMoney(last.rate), discountText(last.discountType, last.discountValue)].filter(Boolean).join(" − ");
  const garmentRate = prices && withGst
    ? expectedGarmentRate({
        hsnCode: item.hsnCode,
        unit: item.unit,
        gstRate: counted.gstRate,
        rate: parseAmount(line.rate) && netRate(counted, { taxableAmount: parseAmount(amount)! }),
      })
    : null;
  const removeButton = (className: string) => (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className={cn("text-muted-foreground hover:text-destructive", className)}
      aria-label={t("removeLine", { name: item.name })}
      title={t("removeLine", { name: item.name })}
      onClick={remove}
    >
      <Trash2 aria-hidden />
    </Button>
  );

  return (
    <li
      className={cn(
        "grid grid-cols-2 gap-x-3 gap-y-3 px-4 py-4 sm:px-5",
        prices ? cn("sm:grid-cols-4 xl:items-start", ROW) : PLAIN_ROW,
      )}
    >
      <div className={cn("col-span-full flex items-start gap-2", prices ? "xl:col-span-1" : "sm:col-span-1")}>
        <div className="min-w-0 flex-1 wrap-anywhere">
          <p className="font-medium">
            <span className="text-muted-foreground tabular-nums">{number}.</span> {item.name}
          </p>
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
            {item.hsnCode ? t("hsnLine", { code: item.hsnCode }) : prices && ti("noHsn")}
            {item.deleted && <StatusBadge tone="grey">{t("itemDeleted")}</StatusBadge>}
          </p>
          <FieldError id={lineFieldId(fid, key, "itemId")} error={error("itemId")} />
        </div>
        {removeButton(cn("-mt-2 -mr-2", prices ? "xl:hidden" : "sm:hidden"))}
      </div>

      <Field id={field("qty").id} label={t("qty")} error={error("qty")} showLabel={!prices}>
        <div className="relative">
          <Input
            {...field("qty")}
            value={line.qty}
            onChange={(event) => set({ qty: event.target.value })}
            inputMode={isWholeUnit(item.unit) ? "numeric" : "decimal"}
            maxLength={16}
            autoComplete="off"
            className="pr-12 tabular-nums"
          />
          <Suffix>{unit}</Suffix>
        </div>
      </Field>

      {prices && (
        <>
          <Field id={field("rate").id} label={t("rate")} error={error("rate")}>
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted-foreground" aria-hidden>
                ₹
              </span>
              <Input
                {...field("rate")}
                value={line.rate}
                onChange={(event) => set({ rate: event.target.value })}
                inputMode="decimal"
                maxLength={18}
                autoComplete="off"
                className="pl-7 tabular-nums"
              />
            </div>
          </Field>

          <Field id={field("discountValue").id} label={t("discount")} error={error("discountValue")}>
            <div className="flex">
              <Input
                {...field("discountValue")}
                value={line.discountValue}
                onChange={(event) => set({ discountValue: event.target.value })}
                inputMode="decimal"
                maxLength={18}
                autoComplete="off"
                className="rounded-r-none border-r-0 tabular-nums"
              />
              <select
                value={line.discountType}
                onChange={(event) => set({ discountType: event.target.value as DiscountType })}
                aria-label={t("discountType")}
                className="h-11 w-14 shrink-0 rounded-r-lg border border-input bg-muted px-1.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm"
              >
                {DISCOUNT_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type === "PERCENT" ? "%" : "₹"}
                  </option>
                ))}
              </select>
            </div>
          </Field>

          {withGst ? (
            <Field id={field("gstRate").id} label={t("gst")} error={error("gstRate")}>
              <NativeSelect {...field("gstRate")} value={line.gstRate} onChange={(event) => set({ gstRate: event.target.value })}>
                {!(GST_RATES as readonly string[]).includes(line.gstRate) && (
                  <NativeSelectOption value={line.gstRate}>{t("pickGst")}</NativeSelectOption>
                )}
                {GST_RATES.map((rate) => (
                  <NativeSelectOption key={rate} value={rate}>
                    {ti("gstOption", { rate })}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </Field>
          ) : (
            <span className="hidden xl:block" />
          )}

          <p className="col-span-full flex items-baseline justify-between gap-3 xl:col-span-1 xl:h-11 xl:items-center xl:justify-end">
            <span className="text-sm text-muted-foreground xl:sr-only">{t("lineTotal")}</span>
            <span className="font-medium tabular-nums">{formatMoney(amount)}</span>
          </p>
        </>
      )}
      {removeButton(prices ? "hidden xl:inline-flex" : "hidden sm:mt-6 sm:inline-flex")}

      <div className="col-span-full grid gap-2 empty:hidden">
        {ordered && <FromOrder line={line} ordered={ordered} unit={unit} onUse={set} />}
        {/* The rate of the order counts more than the last one. */}
        {prices && last && !ordered && (
          <p className="flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
            {lastIsUsed ? (
              t("lastRateSame", { date: last.date })
            ) : (
              <>
                <span>{t("lastRate", { rate: lastText ?? "", date: last.date })}</span>
                <Button
                  type="button"
                  variant="secondary"
                  aria-label={t("useRateName", { name: item.name })}
                  onClick={() =>
                    set({
                      rate: last.rate,
                      discountType: last.discountType ?? "PERCENT",
                      discountValue: last.discountValue ?? "",
                    })
                  }
                >
                  {t("useRate")}
                </Button>
              </>
            )}
          </p>
        )}
        {prices && withGst && line.gstRate !== item.gstRate && (
          <p className="text-sm text-muted-foreground">{t("listGst", { rate: item.gstRate })}</p>
        )}
        {garmentRate && (
          <p role="status" className="flex gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-950 ring-1 ring-amber-600/30">
            <Info className="mt-0.5 size-4 shrink-0 text-amber-700" aria-hidden />
            {ti("garmentHint", { expected: garmentRate })}
          </p>
        )}
        {describing || error("description") ? (
          <Field id={field("description").id} label={t("descriptionField")} error={error("description")} showLabel>
            <Textarea
              {...field("description")}
              value={line.description}
              onChange={(event) => set({ description: event.target.value })}
              rows={2}
              className="min-h-16"
              maxLength={LINE_TEXT_MAX}
              placeholder={t("descriptionPlaceholder")}
            />
          </Field>
        ) : (
          <Button type="button" variant="ghost" className="-ml-2 justify-self-start px-2" onClick={() => setDescribing(true)}>
            <Plus aria-hidden />
            {t("addDescription")}
          </Button>
        )}
      </div>
    </li>
  );
});

/** What the order says about a line: how much is open, its rate when another one was typed, and "too much". */
function FromOrder({
  line,
  ordered,
  unit,
  onUse,
}: {
  line: LineDraft;
  ordered: Ordered;
  unit: string;
  onUse: (values: Partial<LineValues>) => void;
}) {
  const t = useTranslations("invoices");
  const td = useTranslations("documents");
  const withUnit = (qty: Parameters<typeof formatQty>[0]) => `${formatQty(qty)} ${unit}`;
  const typed = readQty(line.qty, line.item.unit);
  const over = "qty" in typed ? moreThanOrdered(ordered, typed.qty) : null;
  const sameRate = parseAmount(line.rate)?.equals(ordered.rate) === true;
  return (
    <>
      <p className="flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
        <span>
          {t(toDec(ordered.billed).isZero() ? "orderedQty" : "orderedBilled", {
            ordered: withUnit(ordered.qty),
            billed: withUnit(ordered.billed),
            open: withUnit(openQty(ordered)),
          })}
        </span>
        {!sameRate && (
          <>
            <span className="font-medium text-foreground">{t("orderedRate", { rate: formatMoney(ordered.rate) })}</span>
            <Button
              type="button"
              variant="secondary"
              aria-label={t("useOrderedRate", { name: line.item.name })}
              onClick={() => onUse({ rate: ordered.rate })}
            >
              {td("useRate")}
            </Button>
          </>
        )}
      </p>
      {over && (
        <p role="status" className="flex gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-950 ring-1 ring-amber-600/30">
          <Info className="mt-0.5 size-4 shrink-0 text-amber-700" aria-hidden />
          {t("moreThanOrdered", { qty: withUnit(over) })}
        </p>
      )}
    </>
  );
}

function Field({
  id,
  label,
  error,
  showLabel = false,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  /** Also at 1280 px, where the others have the table's heading. */
  showLabel?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="grid content-start gap-1.5">
      <Label htmlFor={id} className={cn(!showLabel && "xl:sr-only")}>
        {label}
      </Label>
      {children}
      <FieldError id={id} error={error} />
    </div>
  );
}

function FieldError({ id, error }: { id: string; error?: string }) {
  if (!error) return null;
  return (
    <p id={`${id}-error`} role="alert" className="text-sm text-destructive">
      {error}
    </p>
  );
}

function Suffix({ children }: { children: React.ReactNode }) {
  return (
    <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground" aria-hidden>
      {children}
    </span>
  );
}
