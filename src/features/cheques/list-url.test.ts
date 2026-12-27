import { describe, expect, it } from "vitest";
import { chequeHref, chequesHref, readListView, returnView } from "./list-url";

const back = (href: string) => returnView(Object.fromEntries(new URL(href, "http://x").searchParams));

describe("the address of the cheque list", () => {
  it("starts on this week, and a search on all", () => {
    expect(readListView({})).toEqual({ q: "", show: "week", page: 1 });
    expect(readListView({ q: " 0045 " })).toEqual({ q: "0045", show: "all", page: 1 });
    expect(readListView({ q: "0045", show: "bank", page: "3" })).toEqual({ q: "0045", show: "bank", page: 3 });
    expect(readListView({ show: "nonsense", page: "-2" })).toEqual({ q: "", show: "week", page: 1 });
  });

  it("leaves out what is usual", () => {
    expect(chequesHref()).toBe("/cheques");
    expect(chequesHref({ show: "week", page: 1 })).toBe("/cheques");
    expect(chequesHref({ q: "a", show: "all" })).toBe("/cheques?q=a");
    expect(chequesHref({ q: "a", show: "week" })).toBe("/cheques?q=a&show=week");
    expect(chequesHref({ show: "bounced", page: 2 })).toBe("/cheques?show=bounced&page=2");
  });

  it("comes back from a receipt to the same place, and only there", () => {
    for (const view of [
      { q: "", show: "week" as const, page: 1 },
      { q: "a&b=c", show: "all" as const, page: 2 },
      { q: "", show: "bank" as const, page: 1 },
    ]) {
      expect(back(chequeHref("p1", view))).toEqual(view);
    }
    expect(returnView({})).toBeNull();
    expect(returnView({ cheques: "https://evil.example" })).toEqual({ q: "", show: "week", page: 1 });
  });
});
