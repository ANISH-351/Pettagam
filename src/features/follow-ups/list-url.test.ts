import { describe, expect, it } from "vitest";
import { followUpHref, followUpsHref, readListView, returnView } from "./list-url";

describe("follow-up list addresses", () => {
  it("keeps view, search, person and page on the way to a follow-up and back", () => {
    const view = { show: "overdue", q: "polo & vest", person: "mine", page: 2 } as const;
    const href = new URL(followUpHref("abc", view), "http://x");
    expect(href.pathname).toBe("/follow-ups/abc");
    expect(returnView(Object.fromEntries(href.searchParams))).toEqual(view);
    expect(followUpsHref(view)).toBe("/follow-ups?q=polo+%26+vest&show=overdue&person=mine&page=2");
  });

  it("opens on Today, and ignores anything it doesn't know", () => {
    expect(followUpsHref({ show: "today", page: 1 })).toBe("/follow-ups");
    expect(readListView({ show: "everything", page: "-2", q: ["a"] })).toEqual({ show: "today", q: "", person: "", page: 1 });
    expect(followUpsHref(returnView({ list: "https://evil.example/?q=x" }))).toBe("/follow-ups");
  });
});
