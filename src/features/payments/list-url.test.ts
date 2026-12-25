import { describe, expect, it } from "vitest";
import { newPaymentHref, paymentHref, paymentsHref, readListView, returnView } from "./list-url";

describe("the address of the payment list", () => {
  it("reads what it knows and drops the rest", () => {
    expect(readListView({})).toEqual({ q: "", show: "all", page: 1 });
    expect(readListView({ q: " RCT-2627 ", show: "cash", page: "2" })).toEqual({ q: "RCT-2627", show: "cash", page: 2 });
    expect(readListView({ show: "nonsense", page: "-3" })).toEqual({ q: "", show: "all", page: 1 });
  });

  it("writes only what differs from the start", () => {
    expect(paymentsHref()).toBe("/payments");
    expect(paymentsHref({ show: "all", page: 1 })).toBe("/payments");
    expect(paymentsHref({ q: "sakthi", show: "advance", page: 3 })).toBe("/payments?q=sakthi&show=advance&page=3");
  });

  it("comes back to the same list, and only to the list", () => {
    const view = { q: "polo & co", show: "upi", page: 2 } as const;
    const params = Object.fromEntries(new URL(`http://x${paymentHref("p1", { list: view })}`).searchParams);
    expect(returnView(params)).toEqual(view);
    expect(paymentHref("p1", { list: { q: "", show: "all", page: 1 } })).toBe("/payments/p1");
    expect(paymentsHref(returnView({ list: "https://evil.example/?q=x" }))).toMatch(/^\/payments(\?|$)/);
  });
});

it("the address of the form", () => {
  expect(newPaymentHref()).toBe("/payments/new");
  expect(newPaymentHref({ customer: undefined, invoice: "i1" })).toBe("/payments/new?invoice=i1");
  expect(newPaymentHref({ again: "p1" })).toBe("/payments/new?again=p1");
});
