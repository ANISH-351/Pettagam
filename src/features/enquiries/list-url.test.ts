import { describe, expect, it } from "vitest";
import { enquiriesHref, enquiryHref, readListView, returnView } from "./list-url";

describe("list addresses", () => {
  it("keeps the search, chip and page on the way to an enquiry and back", () => {
    const view = { q: "polo & vest", show: "quoted", page: 3 } as const;
    const href = new URL(enquiryHref("abc", view), "http://x");
    expect(href.pathname).toBe("/enquiries/abc");
    expect(returnView(Object.fromEntries(href.searchParams))).toEqual(view);
    expect(enquiriesHref(view)).toBe("/enquiries?q=polo+%26+vest&show=quoted&page=3");
  });

  it("ignores anything it doesn't know", () => {
    expect(readListView({ show: "everything", page: "-2", q: ["a", "b"] })).toEqual({ q: "", show: "", page: 1 });
    expect(enquiriesHref(returnView({ list: "https://evil.example/?q=x" }))).toBe("/enquiries");
    expect(enquiriesHref(returnView({}))).toBe("/enquiries");
  });

  it("keeps the list when switching to the History tab", () => {
    const href = new URL(enquiryHref("abc", { q: "polo", show: "new" }, "history"), "http://x");
    expect(href.searchParams.get("tab")).toBe("history");
    expect(returnView(Object.fromEntries(href.searchParams))).toEqual({ q: "polo", show: "new", page: 1 });
    expect(enquiryHref("abc", {}, "history")).toBe("/enquiries/abc?tab=history");
  });
});
