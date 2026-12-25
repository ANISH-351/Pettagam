import { describe, expect, it } from "vitest";
import { newQuoteHref, quoteHref, quotesHref, readListView, returnView } from "./list-url";

describe("quotation list address", () => {
  it("reads search, chip and page, and ignores nonsense", () => {
    expect(readListView({ q: " kongu ", show: "sent", page: "3" })).toEqual({ q: "kongu", show: "sent", page: 3 });
    expect(readListView({ show: "deleted", page: "-2" })).toEqual({ q: "", show: "", page: 1 });
    expect(readListView({ q: ["a", "b"], page: "x" })).toEqual({ q: "", show: "", page: 1 });
  });

  it("writes only what is set", () => {
    expect(quotesHref()).toBe("/quotes");
    expect(quotesHref({ q: "QT-2627", show: "expired", page: 2 })).toBe("/quotes?q=QT-2627&show=expired&page=2");
    expect(quotesHref({ show: "", page: 1 })).toBe("/quotes");
  });

  it("a quotation remembers its list, version and tab", () => {
    expect(quoteHref("q1")).toBe("/quotes/q1");
    expect(quoteHref("q1", { tab: "followUps", send: true })).toBe("/quotes/q1?send=1");
    const href = quoteHref("q1", { v: 1, tab: "history", list: { q: "a&b", show: "won", page: 2 } });
    const params = Object.fromEntries(new URL(href, "http://x").searchParams);
    expect(params).toMatchObject({ v: "1", tab: "history" });
    expect(returnView(params)).toEqual({ q: "a&b", show: "won", page: 2 });
  });

  it("the way back can only lead to the list", () => {
    expect(quotesHref(returnView({ list: "https://evil.example/?q=x" }))).toBe("/quotes");
  });

  it("a new one can start from a customer or an enquiry", () => {
    expect(newQuoteHref()).toBe("/quotes/new");
    expect(newQuoteHref({ customerId: "c1" })).toBe("/quotes/new?customer=c1");
    expect(newQuoteHref({ enquiryId: "e1" })).toBe("/quotes/new?enquiry=e1");
  });
});
