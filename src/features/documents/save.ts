import "server-only";
import { getTranslations } from "next-intl/server";
import type { DuplicateMatch } from "@/features/customers/queries";
import { findDuplicates } from "@/features/customers/queries";
import { quickCustomerSchema } from "@/features/customers/schemas";
import type { Unit } from "@/generated/prisma/enums";
import type { MoneyValue } from "@/lib/money";
import type { Changes } from "@/server/activity-log";
import { logActivity } from "@/server/activity-log";
import type { AppContext } from "@/server/auth/current-user";
import { translatedErrors, translatedFieldErrors } from "@/server/form-errors";
import type { ScopedDb, ScopedTx } from "@/server/tenant";
import { checkLines, documentTotals, type DocLine, type LineValues, type TaxRules } from "./lines";
import { docCustomerSelect, docItemSelect, type DocCustomer } from "./queries";
import type { NewCustomerField } from "./schemas";

// What saving a quotation, an order and an invoice have in common. Everything that comes from the form is
// looked up in the company's own records here.

export const person = ({ user }: AppContext) => ({ companyId: user.companyId, userId: user.id });

// ── Whom it is for ──

export type NewCustomer = { name: string; phone: string | null; gstin: string | null; stateCode: string };

type Party = {
  /** A customer who is in the list already. */
  known: DocCustomer | null;
  /** One who is added when the document is saved. */
  added: NewCustomer | null;
  /** By field, translated. */
  errors: Record<string, string>;
};

/** `id` is the picked customer; without one the fields of a new customer count. */
export async function checkCustomer(
  db: ScopedDb,
  id: string | null | undefined,
  fields: Record<NewCustomerField, string>,
): Promise<Party> {
  if (id) {
    const known = await db.customer.findUnique({ where: { id, deletedAt: null }, select: docCustomerSelect });
    const errors: Record<string, string> = {};
    if (!known) errors.customerId = (await getTranslations("customers"))("notFound");
    return { known, added: null, errors };
  }
  const added = quickCustomerSchema.safeParse(fields);
  return added.success
    ? { known: null, added: added.data, errors: {} }
    : { known: null, added: null, errors: await translatedFieldErrors(added.error) };
}

/** Customers who have the new one's mobile or GSTIN already. */
export const sameCustomers = (db: ScopedDb, { phone, gstin }: NewCustomer): Promise<DuplicateMatch[]> =>
  findDuplicates(db, { phones: [phone], gstin });

export async function addCustomer(tx: ScopedTx, ctx: AppContext, data: NewCustomer): Promise<DocCustomer> {
  const customer = await tx.customer.create({
    data: { ...data, companyId: ctx.user.companyId, createdById: ctx.user.id },
    select: docCustomerSelect,
  });
  await logActivity(tx, {
    ...person(ctx),
    entityType: "customer",
    entityId: customer.id,
    entityLabel: customer.name,
    action: "create",
  });
  return customer;
}

// ── The lines ──

export type LineItem = { id: string; name: string; hsnCode: string | null; unit: Unit };

/**
 * The lines, checked against the Items list. A deleted item can stay on a document it is on `already`,
 * but can't be put on another one. Errors are translated, by field.
 */
export async function checkDocumentLines(
  db: ScopedDb,
  values: LineValues[],
  already: ReadonlySet<string>,
): Promise<{ lines: DocLine[]; items: Map<string, LineItem>; errors: Record<string, string> }> {
  const found = await db.item.findMany({
    where: { id: { in: [...new Set(values.map((line) => line.itemId))] } },
    select: docItemSelect,
  });
  const items = new Map<string, LineItem>(
    found.filter((item) => !item.deletedAt || already.has(item.id)).map((item) => [item.id, item]),
  );
  const { lines, errors } = checkLines(values, items);
  return { lines, items, errors: await translatedErrors(errors) };
}

/** Amounts as the exact text the database takes. */
export function money<K extends string>(amounts: Record<K, { toFixed(places: number): string }>): Record<K, string> {
  return Object.fromEntries(
    Object.entries(amounts).map(([key, value]) => [key, (value as { toFixed(places: number): string }).toFixed(2)]),
  ) as Record<K, string>;
}

/** The totals and the rows of a document, ready to be stored; null when they are too large. */
export function documentRows(
  companyId: string,
  lines: DocLine[],
  items: ReadonlyMap<string, LineItem>,
  tax: TaxRules & { placeOfSupply: string },
) {
  const result = documentTotals(lines, tax);
  if (result.tooLarge) return null;
  return {
    totals: { taxType: tax.taxType, placeOfSupply: tax.placeOfSupply, ...money(result.totals) },
    rows: lines.map((line, index) => {
      const item = items.get(line.itemId)!;
      const amounts = money(result.lines[index]);
      return {
        companyId,
        itemId: item.id,
        sortOrder: index + 1,
        name: item.name,
        description: line.description,
        hsnCode: item.hsnCode,
        unit: item.unit,
        qty: line.qty.toFixed(3),
        rate: line.rate.toFixed(2),
        discountType: line.discountType,
        discountValue: line.discountValue?.toFixed(2) ?? null,
        discountAmount: amounts.discountAmount,
        taxableAmount: amounts.taxableAmount,
        gstRate: line.gstRate,
        cgstAmount: amounts.cgstAmount,
        sgstAmount: amounts.sgstAmount,
        igstAmount: amounts.igstAmount,
        lineTotal: amounts.lineTotal,
      };
    }),
  };
}

export type DocumentRow = NonNullable<ReturnType<typeof documentRows>>["rows"][number];

// ── The history ──

/** The texts of a line that the history compares; each kind of text gets an entry of its own. */
export type LineText = { itemId: string; name: string; description: string | null; texts: Record<string, string> };

/**
 * What changed on the lines: `{ "line:Polo T-shirt": [before, after] }`. The key starts with the name of
 * the text ("line", or "qty" and "rate"). The same item twice is counted.
 */
export function lineChanges(before: LineText[], after: LineText[]): Changes {
  const keyed = (lines: LineText[]) => {
    const seen = new Map<string, number>();
    return new Map(
      lines.map((line) => {
        const n = (seen.get(line.itemId) ?? 0) + 1;
        seen.set(line.itemId, n);
        return [`${line.itemId}:${n}`, { ...line, name: n > 1 ? `${line.name} (${n})` : line.name }] as const;
      }),
    );
  };
  const [old, now] = [keyed(before), keyed(after)];
  const changes: Changes = {};
  for (const [key, line] of now) {
    const was = old.get(key);
    for (const [kind, text] of Object.entries(line.texts)) {
      if (was?.texts[kind] !== text) changes[`${kind}:${line.name}`] = [was?.texts[kind] ?? null, text];
    }
    if (was && was.description !== line.description) changes[`line:${line.name}`] ??= [was.description, line.description];
  }
  for (const [key, line] of old) {
    if (now.has(key)) continue;
    for (const [kind, text] of Object.entries(line.texts)) changes[`${kind}:${line.name}`] = [text, null];
  }
  return changes;
}

// ── The last rate ──

type GivenRate = Record<"rate", MoneyValue> & {
  itemId: string;
  discountType: DocLine["discountType"];
  discountValue: MoneyValue | null;
};

/**
 * Remembers what this customer was given. By item, so the last line wins when one is on the document
 * twice. An order or an invoice can be entered days later: a rate from a document after it then stays.
 */
export async function rememberRates(
  tx: ScopedTx,
  input: { companyId: string; customerId: string; type: "quotation" | "order" | "invoice"; number: string; date: Date; lines: GivenRate[] },
): Promise<void> {
  const { companyId, customerId } = input;
  const given = new Map(input.lines.map((line) => [line.itemId, line]));
  if (input.type !== "quotation") {
    const later = await tx.customerItemRate.findMany({
      where: { customerId, itemId: { in: [...given.keys()] }, sourceDate: { gt: input.date } },
      select: { itemId: true },
    });
    for (const { itemId } of later) given.delete(itemId);
  }
  if (given.size === 0) return;
  await tx.customerItemRate.deleteMany({ where: { customerId, itemId: { in: [...given.keys()] } } });
  await tx.customerItemRate.createMany({
    data: [...given.values()].map((line) => ({
      companyId,
      customerId,
      itemId: line.itemId,
      rate: String(line.rate),
      discountType: line.discountType,
      discountValue: line.discountValue === null ? null : String(line.discountValue),
      sourceType: input.type,
      sourceNumber: input.number,
      sourceDate: input.date,
    })),
  });
}
