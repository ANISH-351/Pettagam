import type { ActivityRow } from "@/features/activity/queries";

// The history of an order for the Supervisor (plans/07-orders.md, default 25). Only what is known to be
// free of prices is let through, so a field added later stays hidden until someone lists it here.

const FIELDS = new Set(["status", "cancelReason", "orderDate", "deliveryDate", "buyerPoNumber", "notes", "customer", "quotation"]);
const LINE_TEXTS = ["qty:", "line:"];

export function withoutPrices(rows: ActivityRow[]): ActivityRow[] {
  return rows.flatMap((row): ActivityRow[] => {
    if (row.action === "rates_checked") return [];
    const { changes } = row;
    if (!changes || typeof changes !== "object" || Array.isArray(changes)) return [{ ...row, changes: null }];
    const kept = Object.fromEntries(
      Object.entries(changes).filter(([field]) => FIELDS.has(field) || LINE_TEXTS.some((start) => field.startsWith(start))),
    );
    // A change of rates only: that it happened is about prices too.
    if (row.action === "update" && Object.keys(kept).length === 0) return [];
    return [{ ...row, changes: kept }];
  });
}
