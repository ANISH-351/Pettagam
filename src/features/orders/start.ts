import "server-only";
import type { LineDraft } from "@/features/documents/components/line-editor";
import { docCompany, getDocCustomer, lastRates, searchDocItems, toDocItem } from "@/features/documents/queries";
import { itemCategories, usedHsnCodes } from "@/features/items/queries";
import { toISODate, todayIST } from "@/lib/dates";
import { gstRateText } from "@/lib/gst";
import { can } from "@/lib/permissions";
import type { AppContext } from "@/server/auth/current-user";
import type { OrderStart } from "./components/order-form";
import { savedKey } from "./hidden-rates";
import type { OrderDetail, OrderPrices } from "./queries";

// What the order form starts from, new or saved. For the Supervisor every price is left out here, on
// the server: what isn't sent can't be found in the page either.

/** The parts of the form that don't depend on the order. */
export async function formParts({ db, user }: AppContext) {
  const prices = can(user.role, "orders.viewPrices");
  const canAddItems = can(user.role, "items.manage");
  const [{ stateCode, withGst, roundOffTotals }, firstItems, categories, hsnCodes] = await Promise.all([
    docCompany(db, user.companyId),
    searchDocItems(db, "", can(user.role, "items.viewRates")),
    canAddItems ? itemCategories(db) : [],
    canAddItems ? usedHsnCodes(db) : [],
  ]);
  return {
    company: { stateCode, withGst, roundOffTotals },
    firstItems,
    categories,
    hsnCodes,
    prices,
    canAddItems,
    canAddCustomers: can(user.role, "customers.create"),
    canRestore: can(user.role, "customers.delete"),
    today: toISODate(todayIST()),
  };
}

export async function newStart({ db, user }: AppContext, customerId?: string): Promise<OrderStart> {
  const today = toISODate(todayIST());
  const customer = customerId ? await getDocCustomer(db, customerId, can(user.role, "customers.view")) : null;
  return {
    stamp: today,
    customer,
    added: null,
    values: { orderDate: today, deliveryDate: "", buyerPoNumber: "", notes: "" },
    lines: [],
    rates: customer && can(user.role, "orders.viewPrices") ? await lastRates(db, customer.id) : {},
  };
}

/** `prices` is null for the Supervisor. */
export async function savedStart(
  { db, user }: AppContext,
  order: OrderDetail,
  prices: OrderPrices | null,
): Promise<OrderStart> {
  const { id, name, city } = order.customer;
  return {
    stamp: order.updatedAt.toISOString(),
    id: order.id,
    customer: prices
      ? { id, name, city, phone: prices.customer.phone, gstin: prices.customer.gstin, stateCode: prices.customer.stateCode, creditDays: null }
      : { id, name, city, phone: null, gstin: null, stateCode: null, creditDays: null },
    added: null,
    values: {
      orderDate: toISODate(order.orderDate),
      deliveryDate: order.deliveryDate ? toISODate(order.deliveryDate) : "",
      buyerPoNumber: order.buyerPoNumber ?? "",
      notes: order.notes ?? "",
    },
    lines: prices ? prices.items.map(pricedLine) : await plainLines({ db, user }, order),
    rates: prices ? await lastRates(db, id) : {},
  };
}

const pricedLine = (line: OrderPrices["items"][number], index: number): LineDraft => ({
  key: savedKey(index),
  itemId: line.itemId,
  item: toDocItem(line.item, true),
  description: line.description ?? "",
  qty: line.qty.toString(),
  rate: line.rate.toFixed(2),
  discountType: line.discountType ?? "PERCENT",
  discountValue: line.discountValue?.toString() ?? "",
  gstRate: gstRateText(line.gstRate),
});

async function plainLines({ db }: AppContext, order: OrderDetail): Promise<LineDraft[]> {
  const found = await db.item.findMany({
    where: { id: { in: [...new Set(order.items.map((line) => line.itemId))] } },
    select: { id: true, deletedAt: true },
  });
  const deleted = new Set(found.filter((item) => item.deletedAt).map((item) => item.id));
  return order.items.map((line, index) => ({
    key: savedKey(index),
    itemId: line.itemId,
    item: {
      id: line.itemId,
      name: line.name,
      hsnCode: line.hsnCode,
      unit: line.unit,
      gstRate: "0",
      rate: null,
      description: null,
      deleted: deleted.has(line.itemId),
    },
    description: line.description ?? "",
    qty: line.qty.toString(),
    rate: "",
    discountType: "PERCENT",
    discountValue: "",
    gstRate: "0",
  }));
}
