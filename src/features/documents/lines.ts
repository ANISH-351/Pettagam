import { z } from "zod";
import type { DiscountType, Unit } from "@/generated/prisma/enums";
import {
  calculateDocument,
  GST_RATES,
  gstRateText,
  type DocumentTotals,
  type LineInput,
  type LineResult,
  type TaxType,
} from "@/lib/gst";
import { D, formatMoney, parseAmount, toDec, type Dec, type MoneyValue } from "@/lib/money";
import { formatQty, readQty } from "@/lib/quantity";
import { err, fieldErrorsOf, optionalAmount, optionalText } from "@/lib/validation";

// The lines of a quotation or an order (later also of an invoice): what the form sends, the checks, and
// the totals. The browser and the server use the same code; only the server's result is saved.

export const MAX_LINES = 100;
export const LINE_TEXT_MAX = 500;
/** The largest amount a Decimal(14,2) column holds. */
const MAX_AMOUNT = new D("999999999999.99");

export const DISCOUNT_TYPES = ["PERCENT", "AMOUNT"] as const satisfies readonly DiscountType[];

/** One line as it is typed. `key` is the browser's name for it, so an error finds its line again. */
export type LineValues = {
  key: string;
  itemId: string;
  description: string;
  qty: string;
  rate: string;
  discountType: DiscountType;
  discountValue: string;
  gstRate: string;
};

/** One line after the checks. */
export type DocLine = {
  itemId: string;
  description: string | null;
  qty: Dec;
  rate: Dec;
  discountType: DiscountType | null;
  discountValue: Dec | null;
  gstRate: string;
};

const text = z.string().max(2000);
const linesShape = z
  .array(
    z.object({
      key: z.string().regex(/^[\w-]{1,40}$/),
      itemId: z.string().min(1).max(64),
      description: text,
      qty: text,
      rate: text,
      discountType: z.enum(DISCOUNT_TYPES),
      discountValue: text,
      gstRate: text,
    }),
  )
  .max(MAX_LINES);

/** The form's hidden `lines` field; null when it isn't what our form sends. */
export function parseLines(json: string): LineValues[] | null {
  try {
    const parsed = linesShape.safeParse(JSON.parse(json));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

const lineSchema = (unit: Unit) =>
  z
    .object({
      itemId: z.string(),
      description: optionalText(LINE_TEXT_MAX),
      qty: z.string().transform((value, ctx): Dec => {
        const result = readQty(value, unit);
        if ("qty" in result) return result.qty;
        ctx.addIssue({ code: "custom", message: result.problem });
        return z.NEVER;
      }),
      // 0 is allowed: a free sample is on the quotation too.
      rate: optionalAmount.transform((value, ctx): Dec => {
        if (value) return value;
        ctx.addIssue({ code: "custom", message: err("required") });
        return z.NEVER;
      }),
      discountType: z.enum(DISCOUNT_TYPES),
      discountValue: optionalAmount,
      gstRate: z.enum(GST_RATES, { error: err("pickGstRate") }),
    })
    .transform((line, ctx): DocLine => {
      const gross = line.qty.times(line.rate);
      if (gross.greaterThan(MAX_AMOUNT)) {
        ctx.addIssue({ code: "custom", path: ["rate"], message: err("amountTooLarge") });
      }
      const discount = line.discountValue?.isZero() ? null : line.discountValue;
      if (discount && line.discountType === "PERCENT" && discount.greaterThan(100)) {
        ctx.addIssue({ code: "custom", path: ["discountValue"], message: err("percentTooHigh") });
      }
      if (discount && line.discountType === "AMOUNT" && discount.greaterThan(gross)) {
        ctx.addIssue({ code: "custom", path: ["discountValue"], message: err("discountTooLarge") });
      }
      return { ...line, discountType: discount ? line.discountType : null, discountValue: discount };
    });

/** Where the form shows an error of a line. */
export const lineErrorKey = (key: string, field: keyof LineValues) => `lines.${key}.${field}`;

/**
 * Checks every line. `items` are the company's own items, loaded by the server: a line whose item
 * isn't among them is refused. Errors are errors.* keys by field: "lines" or "lines.<key>.qty".
 */
export function checkLines(
  values: LineValues[],
  items: ReadonlyMap<string, { unit: Unit }>,
): { lines: DocLine[]; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  if (values.length === 0) errors.lines = err("noLines");
  const lines = values.flatMap((value) => {
    const item = items.get(value.itemId);
    if (!item) {
      errors[lineErrorKey(value.key, "itemId")] = err("itemGone");
      return [];
    }
    const parsed = lineSchema(item.unit).safeParse(value);
    if (parsed.success) return [parsed.data];
    for (const [field, message] of Object.entries(fieldErrorsOf(parsed.error))) {
      errors[lineErrorKey(value.key, field as keyof LineValues)] = message;
    }
    return [];
  });
  return { lines, errors };
}

export type TaxRules = {
  taxType: TaxType;
  /** false when the company has no GSTIN: it may not charge GST. */
  withGst: boolean;
  roundOffTotal: boolean;
};

/**
 * The totals. Without a GSTIN the lines keep their GST rate, but nothing is charged; so the rates are
 * still there on the day the company registers.
 */
export function documentTotals(
  lines: LineInput[],
  { taxType, withGst, roundOffTotal }: TaxRules,
): { lines: LineResult[]; totals: DocumentTotals; tooLarge: boolean } {
  const result = calculateDocument({
    lines: withGst ? lines : lines.map((line) => ({ ...line, gstRate: "0" })),
    taxType,
    roundOffTotal,
  });
  return { ...result, tooLarge: result.totals.grandTotal.greaterThan(MAX_AMOUNT) };
}

type Countable = Pick<DocLine, "qty" | "rate" | "discountType" | "discountValue" | "gstRate">;

/** A half-typed line counts as far as it can be read, so the total never jumps to an error while typing. */
export function readableLine(value: LineValues): Countable {
  const qty = value.qty.replace(/[,\s]/g, "");
  const discount = parseAmount(value.discountValue);
  return {
    qty: /^\d{1,9}(\.\d*)?$/.test(qty) ? toDec(qty) : new D(0),
    rate: parseAmount(value.rate.replace(/\.$/, "")) ?? new D(0),
    discountType: discount ? value.discountType : null,
    discountValue: discount,
    gstRate: (GST_RATES as readonly string[]).includes(value.gstRate) ? value.gstRate : "0",
  };
}

/** Was GST left out of a saved document, because the company had no GSTIN? Then it doesn't mention GST. */
export function chargesGst(lines: { gstRate: MoneyValue; taxableAmount: MoneyValue; lineTotal: MoneyValue }[]): boolean {
  return !lines.some(
    (line) => !toDec(line.gstRate).isZero() && !toDec(line.taxableAmount).isZero() && toDec(line.lineTotal).equals(toDec(line.taxableAmount)),
  );
}

/** The price of one unit after the discount: what the garment limit is compared with. */
export function netRate(line: Pick<Countable, "qty" | "rate">, result: Pick<LineResult, "taxableAmount">): Dec {
  return line.qty.isZero() ? line.rate : result.taxableAmount.dividedBy(line.qty);
}

/** "5%" or "₹250.00" */
export function discountText(type: DiscountType | null, value: MoneyValue | null): string | null {
  if (!type || value === null) return null;
  return type === "PERCENT" ? `${toDec(value).toString()}%` : formatMoney(value);
}

type Priced = Pick<DocLine, "discountType"> & Record<"rate" | "gstRate", MoneyValue> & { discountValue: MoneyValue | null };

/** "₹185.00 − 5%, GST 5%" */
export function rateSummary(line: Priced): string {
  const discount = discountText(line.discountType, line.discountValue);
  return `${formatMoney(line.rate)}${discount ? ` − ${discount}` : ""}, GST ${gstRateText(line.gstRate)}%`;
}

/** "500 pcs × ₹185.00 − 5%, GST 5%": one line of a document in the history. */
export function lineSummary(line: Priced & { qty: MoneyValue }, unit: string): string {
  return `${formatQty(line.qty)} ${unit} × ${rateSummary(line)}`;
}
