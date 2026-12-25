import { describe, expect, it } from "vitest";
import { invoiceHref, invoicesHref, newInvoiceHref, readListView, returnView } from "./list-url";

describe("the address of the invoice list", () => {
  it("starts on the unpaid invoices, and searches through all", () => {
    expect(readListView({})).toEqual({ q: "", show: "unpaid", page: 1 });
    expect(readListView({ q: " INV-2627 " })).toEqual({ q: "INV-2627", show: "all", page: 1 });
    expect(readListView({ q: "erode", show: "unpaid" })).toEqual({ q: "erode", show: "unpaid", page: 1 });
    expect(readListView({ show: "nonsense", page: "-3" })).toEqual({ q: "", show: "unpaid", page: 1 });
  });

  it("writes only what differs from the start", () => {
    expect(invoicesHref()).toBe("/invoices");
    expect(invoicesHref({ show: "unpaid" })).toBe("/invoices");
    expect(invoicesHref({ show: "overdue", page: 2 })).toBe("/invoices?show=overdue&page=2");
    expect(invoicesHref({ q: "erode", show: "all" })).toBe("/invoices?q=erode");
    expect(invoicesHref({ q: "erode", show: "unpaid" })).toBe("/invoices?q=erode&show=unpaid");
    for (const view of [{ q: "a b", show: "unpaid", page: 1 }, { q: "", show: "all", page: 3 }] as const) {
      expect(readListView(Object.fromEntries(new URL(`http://x${invoicesHref(view)}`).searchParams))).toEqual(view);
    }
  });

  it("comes back to the same list, and only to the list", () => {
    const view = { q: "polo & co", show: "overdue", page: 2 } as const;
    const params = Object.fromEntries(new URL(`http://x${invoiceHref("i1", { list: view })}`).searchParams);
    expect(returnView(params)).toEqual(view);
    expect(invoiceHref("i1", { list: { q: "", show: "unpaid", page: 1 } })).toBe("/invoices/i1");
    expect(invoicesHref(returnView({ list: "https://evil.example/?q=x" }))).toMatch(/^\/invoices(\?|$)/);
  });
});

it("the address of the form", () => {
  expect(newInvoiceHref()).toBe("/invoices/new");
  expect(newInvoiceHref({ order: "o1" })).toBe("/invoices/new?order=o1");
  expect(newInvoiceHref({ customer: undefined, again: "i1" })).toBe("/invoices/new?again=i1");
});
