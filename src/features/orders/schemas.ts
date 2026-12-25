import { z } from "zod";
import { day, NOTES_MAX, pastDayProblem } from "@/features/documents/schemas";
import { addDays } from "@/lib/dates";
import { err, optionalText, requiredText } from "@/lib/validation";

export { NOTES_MAX };
export const PO_MAX = 40;
export const CANCEL_REASON_MAX = 500;
/** A delivery date can be at most a year ahead. */
export const MAX_DELIVERY_DAYS = 365;

/** What the order form sends besides the customer and the lines. */
export const ORDER_FIELDS = ["orderDate", "deliveryDate", "buyerPoNumber", "notes"] as const;
/** The same without the date: an order made from a quotation is dated today. */
export const FROM_QUOTE_FIELDS = ["deliveryDate", "buyerPoNumber", "notes"] as const;

const fields = { deliveryDate: day, buyerPoNumber: optionalText(PO_MAX), notes: optionalText(NOTES_MAX) };

/** Every order needs a delivery date, or it could never show as late (plans/07-orders.md, Q3). */
function checkDelivery(deliveryDate: Date, orderDate: Date, today: Date, ctx: z.RefinementCtx) {
  const message =
    deliveryDate < orderDate
      ? err("deliveryBeforeOrder")
      : deliveryDate > addDays(today, MAX_DELIVERY_DAYS)
        ? err("dayTooFar", { days: MAX_DELIVERY_DAYS })
        : null;
  if (message) ctx.addIssue({ code: "custom", path: ["deliveryDate"], message });
}

/** `saved` is the date an order already has: it stays allowed, however old it is. */
export const orderSchema = (today: Date, saved?: Date) =>
  z.object({ orderDate: day, ...fields }).superRefine(({ orderDate, deliveryDate }, ctx) => {
    if (orderDate.getTime() !== saved?.getTime()) {
      const message = pastDayProblem(orderDate, today);
      if (message) ctx.addIssue({ code: "custom", path: ["orderDate"], message });
    }
    checkDelivery(deliveryDate, orderDate, today, ctx);
  });

export const fromQuoteSchema = (today: Date) =>
  z.object(fields).superRefine(({ deliveryDate }, ctx) => checkDelivery(deliveryDate, today, today, ctx));

export const cancelSchema = z.object({ reason: requiredText(CANCEL_REASON_MAX) });
