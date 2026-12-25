import { describe, expect, it } from "vitest";
import type { ActivityRow } from "@/features/activity/queries";
import { withoutPrices } from "./history";

const row = (action: string, changes: ActivityRow["changes"]): ActivityRow => ({
  id: "1",
  createdAt: new Date(0),
  action,
  entityType: "order",
  entityId: "o1",
  entityLabel: "SO-2627-0001 · Annai Garments",
  changes,
  user: { name: "Anish" },
});

describe("the history the Supervisor sees", () => {
  it("has quantities, dates and steps, but no amounts", () => {
    const rows = withoutPrices([
      row("create", {
        grandTotal: [null, "146475.00"],
        deliveryDate: [null, "2027-01-08"],
        "qty:Polo T-shirt": [null, "500 pcs"],
        "rate:Polo T-shirt": [null, "₹272.00 − 2%, GST 5%"],
      }),
      row("status", { status: ["CONFIRMED", "IN_PROGRESS"] }),
    ]);
    expect(rows.map(({ changes }) => changes)).toEqual([
      { deliveryDate: [null, "2027-01-08"], "qty:Polo T-shirt": [null, "500 pcs"] },
      { status: ["CONFIRMED", "IN_PROGRESS"] },
    ]);
    expect(JSON.stringify(rows)).not.toMatch(/₹|146475|272/);
  });

  it("doesn't mention that only rates changed or were checked", () => {
    expect(withoutPrices([row("update", { "rate:Polo T-shirt": ["₹272.00, GST 5%", "₹280.00, GST 5%"], grandTotal: ["1", "2"] })])).toEqual([]);
    expect(withoutPrices([row("rates_checked", null)])).toEqual([]);
  });

  it("hides fields it doesn't know", () => {
    expect(withoutPrices([row("status", { advance: [null, "500"] })])[0].changes).toEqual({});
  });
});
