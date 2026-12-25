import { describe, expect, it } from "vitest";
import { orderHref, ordersHref, readListView, returnView } from "./list-url";

describe("the address of the order list", () => {
  it("starts on the open orders, and searches through all", () => {
    expect(readListView({})).toEqual({ q: "", show: "open", page: 1 });
    expect(readListView({ q: " SO-2627 " })).toEqual({ q: "SO-2627", show: "all", page: 1 });
    expect(readListView({ q: "erode", show: "open" })).toEqual({ q: "erode", show: "open", page: 1 });
    expect(readListView({ show: "nonsense", page: "-3" })).toEqual({ q: "", show: "open", page: 1 });
  });

  it("writes only what differs from the start", () => {
    expect(ordersHref()).toBe("/orders");
    expect(ordersHref({ show: "open" })).toBe("/orders");
    expect(ordersHref({ show: "late", page: 2 })).toBe("/orders?show=late&page=2");
    expect(ordersHref({ q: "erode", show: "all" })).toBe("/orders?q=erode");
    expect(ordersHref({ q: "erode", show: "open" })).toBe("/orders?q=erode&show=open");
    for (const view of [{ q: "a b", show: "open", page: 1 }, { q: "", show: "all", page: 3 }] as const) {
      expect(readListView(Object.fromEntries(new URL(`http://x${ordersHref(view)}`).searchParams))).toEqual(view);
    }
  });

  it("comes back to the same list, and only to the list", () => {
    const view = { q: "polo & co", show: "late", page: 2 } as const;
    const params = Object.fromEntries(new URL(`http://x${orderHref("o1", { list: view })}`).searchParams);
    expect(returnView(params)).toEqual(view);
    expect(orderHref("o1", { list: { q: "", show: "open", page: 1 } })).toBe("/orders/o1");
    expect(ordersHref(returnView({ list: "https://evil.example/?q=x" }))).toMatch(/^\/orders(\?|$)/);
  });
});
