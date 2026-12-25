import { expect, it } from "vitest";
import { moneyHref, readMoneyView } from "./list-url";

it("reads the address of Money to receive, and drops what it doesn't know", () => {
  expect(readMoneyView({})).toEqual({ q: "", show: "all", age: null, page: 1 });
  expect(readMoneyView({ q: " erode ", show: "overdue", age: "old", page: "2" })).toEqual({ q: "erode", show: "overdue", age: "old", page: 2 });
  expect(readMoneyView({ show: "x", age: "45", page: "0" })).toEqual({ q: "", show: "all", age: null, page: 1 });
});

it("writes only what differs from the start", () => {
  expect(moneyHref()).toBe("/money");
  expect(moneyHref({ show: "all", age: null, page: 1 })).toBe("/money");
  const view = { q: "a & b", show: "reminded", age: "60", page: 3 } as const;
  expect(readMoneyView(Object.fromEntries(new URL(`http://x${moneyHref(view)}`).searchParams))).toEqual(view);
});
