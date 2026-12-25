import { describe, expect, it } from "vitest";
import { billedProblems, savedLines } from "./kept-lines";

const saved = [
  { id: "a", itemId: "polo", invoicedQty: "0" },
  { id: "b", itemId: "tee", invoicedQty: "400" },
  { id: "c", itemId: "polo", invoicedQty: "10.5" },
];
const ids = (typed: { key: string; itemId: string }[]) => savedLines(typed, saved).map((line) => line?.id ?? null);

describe("savedLines", () => {
  it("knows a line by its key and item, in any sequence", () => {
    expect(ids([{ key: "s3", itemId: "polo" }, { key: "n1", itemId: "cap" }, { key: "s1", itemId: "polo" }])).toEqual(["c", null, "a"]);
  });
  it("doesn't take a key for another item, or twice", () => {
    expect(ids([{ key: "s1", itemId: "cap" }, { key: "s2", itemId: "tee" }, { key: "s2", itemId: "tee" }])).toEqual([null, "b", null]);
  });
  it("finds a billed line that was added again, but not one that isn't billed", () => {
    expect(ids([{ key: "n1", itemId: "tee" }, { key: "n2", itemId: "polo" }, { key: "n3", itemId: "polo" }])).toEqual(["b", "c", null]);
  });
});

describe("billedProblems", () => {
  it("a billed line can't go, or get smaller than what is billed", () => {
    const [a, b, c] = saved;
    expect(billedProblems([a, b, c], ["1", "400", "10.5"], saved)).toEqual({ missing: [], tooLow: [] });
    expect(billedProblems([null, b], ["1", "399.999"], saved)).toEqual({ missing: [c], tooLow: [{ line: b, index: 1 }] });
  });
});
