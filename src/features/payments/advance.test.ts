import { describe, expect, it } from "vitest";
import { advanceOf, quickAmounts, takeAdvances } from "./advance";

const texts = ({ received, left, over }: ReturnType<typeof advanceOf>) => [received, left, over].map((one) => one.toFixed(2));

describe("the advance on an order", () => {
  it("counts receipts that hold, not cancelled ones or bounced cheques", () => {
    expect(texts(advanceOf("1000", []))).toEqual(["0.00", "1000.00", "0.00"]);
    expect(
      texts(
        advanceOf("1000", [
          { amount: "200.10", status: "CLEARED" },
          { amount: "300.20", status: "PENDING" },
          { amount: "400", status: "CANCELLED" },
          { amount: "500", status: "BOUNCED" },
        ]),
      ),
    ).toEqual(["500.30", "499.70", "0.00"]);
  });

  it("says how much is over when the order became smaller", () => {
    expect(texts(advanceOf("300", [{ amount: "500", status: "CLEARED" }]))).toEqual(["500.00", "0.00", "200.00"]);
  });

  it("offers 25%, 50% and everything", () => {
    expect(quickAmounts("146475", "146475")).toEqual([
      { share: 25, amount: "36619.00" },
      { share: 50, amount: "73238.00" },
      { share: 100, amount: "146475.00" },
    ]);
  });

  it("doesn't offer more than what is left", () => {
    expect(quickAmounts("1000", "400")).toEqual([
      { share: 25, amount: "250.00" },
      { share: 100, amount: "400.00" },
    ]);
    expect(quickAmounts("1000", "500").map(({ share }) => share)).toEqual([25, 100]);
    expect(quickAmounts("1000", "0")).toEqual([]);
    expect(quickAmounts("0", "0")).toEqual([]);
  });
});

describe("takeAdvances", () => {
  const holding = (id: string, unallocated: string, orderId: string | null, order: Parameters<typeof takeAdvances>[2][number]["order"] = null) => ({ id, unallocated, orderId, order });
  const open = { status: "CONFIRMED" as const, allBilled: false };
  const taken = (...args: Parameters<typeof takeAdvances>) => takeAdvances(...args).map(({ paymentId, amount }) => `${paymentId} ${amount.toFixed(2)}`);

  it("takes as much as fits, the advance of this order first", () => {
    const rows = [holding("old", "300", null), holding("mine", "500", "o1", open)];
    expect(taken("1000", "o1", rows)).toEqual(["mine 500.00", "old 300.00"]);
    expect(taken("400", "o1", rows)).toEqual(["mine 400.00"]);
    expect(taken("500", "o1", rows)).toEqual(["mine 500.00"]);
    expect(taken("0", "o1", rows)).toEqual([]);
  });

  it("leaves the advance of another open order, but takes what a finished one left over", () => {
    expect(taken("100", "o1", [holding("a", "50", "o2", open)])).toEqual([]);
    expect(taken("100", null, [holding("a", "50", "o2", open)])).toEqual([]);
    for (const order of [
      { status: "CANCELLED" as const, allBilled: false },
      { status: "COMPLETED" as const, allBilled: false },
      { status: "READY" as const, allBilled: true },
    ]) {
      expect(taken("100", null, [holding("a", "50", "o2", order)])).toEqual(["a 50.00"]);
    }
  });
});
