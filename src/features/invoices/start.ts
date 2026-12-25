import "server-only";
import type { LineDraft } from "@/features/documents/components/line-editor";
import type { LineValues } from "@/features/documents/lines";
import { docCompany, getDocCustomer, lastRates, searchDocItems, toDocItem, type DocCustomer } from "@/features/documents/queries";
import { itemCategories, usedHsnCodes } from "@/features/items/queries";
import { moneyFor } from "@/features/payments/settle";
import { toISODate, todayIST } from "@/lib/dates";
import { gstRateText } from "@/lib/gst";
import { D, toDec } from "@/lib/money";
import { can } from "@/lib/permissions";
import type { AppContext } from "@/server/auth/current-user";
import type { InvoiceStart } from "./components/invoice-form";
import { billedStamp, openQty, orderLineKey, shareOfDiscount, type Ordered } from "./from-order";
import { billableOrder, dueDateFor, neighbours, type BillableOrder, type InvoiceDetail } from "./queries";

// What the invoice form starts from: an order, a customer, a cancelled invoice, or a saved one.

/** The parts of the form that don't depend on the invoice. */
export async function formParts({ db, user }: AppContext) {
  const canAddItems = can(user.role, "items.manage");
  const [{ stateCode, withGst, roundOffTotals, defaultCreditDays }, firstItems, categories, hsnCodes] = await Promise.all([
    docCompany(db, user.companyId),
    searchDocItems(db, "", true),
    canAddItems ? itemCategories(db) : [],
    canAddItems ? usedHsnCodes(db) : [],
  ]);
  return {
    company: { stateCode, withGst, roundOffTotals },
    usualCreditDays: defaultCreditDays,
    firstItems,
    categories,
    hsnCodes,
    canAddItems,
    canAddCustomers: can(user.role, "customers.create"),
    canRestore: can(user.role, "customers.delete"),
    today: toISODate(todayIST()),
  };
}

type SavedLine = Pick<
  InvoiceDetail["items"][number],
  "itemId" | "item" | "description" | "qty" | "rate" | "discountType" | "discountValue" | "gstRate"
>;

const draft = (key: string, line: SavedLine, values: Partial<LineValues> = {}): LineDraft => ({
  key,
  itemId: line.itemId,
  item: toDocItem(line.item, true),
  description: line.description ?? "",
  qty: line.qty.toString(),
  rate: line.rate.toFixed(2),
  discountType: line.discountType ?? "PERCENT",
  discountValue: (line.discountType === "AMOUNT" ? line.discountValue?.toFixed(2) : line.discountValue?.toString()) ?? "",
  gstRate: gstRateText(line.gstRate),
  ...values,
});

/** The lines of an order: what was ordered, and what other invoices have of it. */
function fromOrder(order: BillableOrder, exceptInvoice?: string) {
  const ordered: Record<string, Ordered> = {};
  const lines = order.items.map((line) => {
    const others = line.invoiceItems.filter((one) => one.invoiceId !== exceptInvoice);
    const sum = (key: "qty" | "discountAmount") => others.reduce((total, one) => total.plus(toDec(one[key])), new D(0));
    const key = orderLineKey(line.id);
    const info: Ordered = {
      qty: line.qty.toString(),
      billed: sum("qty").toString(),
      rate: line.rate.toFixed(2),
      discountType: line.discountType,
      discountValue: line.discountValue?.toString() ?? null,
      billedDiscount: sum("discountAmount").toFixed(2),
    };
    ordered[key] = info;
    const open = openQty(info);
    return draft(key, line, { qty: open.isZero() ? "" : open.toString(), discountValue: shareOfDiscount(info, open) });
  });
  return {
    ordered,
    /** Every line of the order, with what is still open: for a line that is added again. */
    orderLines: lines,
    order: { id: order.id, number: order.number, billed: billedStamp(order.items) },
  };
}

const NO_ORDER = { ordered: {} as Record<string, Ordered>, orderLines: [], order: null };

export type OrderProblem = "orderCancelled" | "ratesToCheck" | "customerDeleted";

/** Why no invoice can be made from an order now; null when it can. */
export function cantBill(order: BillableOrder): OrderProblem | null {
  if (order.status === "CANCELLED") return "orderCancelled";
  if (order.ratesToCheck) return "ratesToCheck";
  return order.customer.deletedAt ? "customerDeleted" : null;
}

type From = { customerId?: string; order?: BillableOrder | null; again?: InvoiceDetail | null };

/** A new invoice. `again` is a cancelled one that is made once more, with everything filled in. */
export async function newStart({ db, user }: AppContext, { customerId, order, again }: From): Promise<InvoiceStart> {
  const today = todayIST();
  const wanted = order?.customerId ?? again?.customerId ?? customerId;
  const [customer, company, { before }] = await Promise.all([
    wanted ? getDocCustomer(db, wanted, true) : null,
    docCompany(db, user.companyId),
    neighbours(db),
  ]);
  const parts = order ? fromOrder(order) : NO_ORDER;
  const held = customer ? await moneyFor(db, { customerId: customer.id, orderId: order?.id ?? null }) : new D(0);
  const lines = again
    ? again.items.map((line, index) => {
        const key = line.orderItemId && orderLineKey(line.orderItemId);
        return draft(key && parts.ordered[key] ? key : `s${index + 1}`, line);
      })
    : parts.orderLines.filter((line) => line.qty !== "");
  return {
    stamp: [toISODate(today), order?.id, parts.order?.billed, again?.id, held.toFixed(2)].join("|"),
    customer,
    added: null,
    ...parts,
    lines,
    rates: customer ? await lastRates(db, customer.id) : {},
    held: held.toFixed(2),
    dates: { min: before && toISODate(before.invoiceDate), max: toISODate(today) },
    dueTyped: null,
    values: {
      invoiceDate: toISODate(today),
      buyerPoNumber: again?.buyerPoNumber ?? order?.buyerPoNumber ?? "",
      shipToAddress: again?.shipToAddress ?? "",
      notes: again?.notes ?? "",
      terms: (again ? again.terms : company.invoiceTerms) ?? "",
    },
  };
}

export async function savedStart({ db, user }: AppContext, invoice: InvoiceDetail): Promise<InvoiceStart> {
  const { customer: buyer } = invoice;
  const customer: DocCustomer = {
    id: buyer.id,
    name: buyer.name,
    city: buyer.city,
    phone: buyer.phone,
    gstin: buyer.gstin,
    stateCode: buyer.stateCode,
    creditDays: buyer.creditDays,
  };
  const [order, company, { before, after }, held, rates] = await Promise.all([
    invoice.orderId ? billableOrder(db, invoice.orderId) : null,
    docCompany(db, user.companyId),
    neighbours(db, invoice),
    moneyFor(db, { customerId: buyer.id, orderId: invoice.orderId, invoiceId: invoice.id }),
    lastRates(db, buyer.id),
  ]);
  const parts = order ? fromOrder(order, invoice.id) : NO_ORDER;
  const usualDue = dueDateFor(invoice.invoiceDate, buyer.creditDays, company.defaultCreditDays);
  const dueDate = toISODate(invoice.dueDate);
  return {
    stamp: invoice.updatedAt.toISOString(),
    id: invoice.id,
    customer,
    added: null,
    ...parts,
    lines: invoice.items.map((line, index) => draft(line.orderItemId ? orderLineKey(line.orderItemId) : `s${index + 1}`, line)),
    rates,
    held: held.toFixed(2),
    dates: { min: before && toISODate(before.invoiceDate), max: toISODate(after?.invoiceDate ?? todayIST()) },
    dueTyped: dueDate === toISODate(usualDue) ? null : dueDate,
    values: {
      invoiceDate: toISODate(invoice.invoiceDate),
      buyerPoNumber: invoice.buyerPoNumber ?? "",
      shipToAddress: invoice.shipToAddress ?? "",
      notes: invoice.notes ?? "",
      terms: invoice.terms ?? "",
    },
  };
}
