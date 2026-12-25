import { describe, expect, it } from "vitest";
import { toDec } from "@/lib/money";
import { shareHeld, shareOut, shareProblem, ticksFrom, type Draft, type OpenBill, workOut } from "./allocate";

const bills: OpenBill[] = [
  { id: "a", left: "10000.00", total: "10000.00" },
  { id: "b", left: "20000.50", total: "45000.00" },
  { id: "c", left: "30000.00", total: "30000.00" },
];
const plain = (shares: ReadonlyMap<string, { toFixed(digits: number): string }>) =>
  Object.fromEntries([...shares].map(([id, amount]) => [id, amount.toFixed(2)]));
const tick = (...ids: string[]) => ids.map((id) => ({ id, amount: null }));

describe("shareOut", () => {
  it("pays the first bill first, and keeps what is too much", () => {
    const some = shareOut("12000", bills, null);
    expect(plain(some.shares)).toEqual({ a: "10000.00", b: "2000.00" });
    expect(some.over.toFixed(2)).toBe("0.00");
    const much = shareOut("70000", bills, null);
    expect(plain(much.shares)).toEqual({ a: "10000.00", b: "20000.50", c: "30000.00" });
    expect(much.over.toFixed(2)).toBe("9999.50");
  });

  it("keeps to the ticked bills", () => {
    const { shares, over } = shareOut("35000", bills, tick("c", "a"));
    expect(plain(shares)).toEqual({ a: "10000.00", c: "25000.00" });
    expect(over.toFixed(2)).toBe("0.00");
    expect(shareOut("500", bills, []).over.toFixed(2)).toBe("500.00");
  });

  it("keeps a typed amount, also when it is too much", () => {
    const { shares, over } = shareOut("12000", bills, [{ id: "c", amount: toDec("5000") }, ...tick("a")]);
    expect(plain(shares)).toEqual({ c: "5000.00", a: "7000.00" });
    expect(over.isZero()).toBe(true);
    expect(shareOut("100", bills, [{ id: "c", amount: toDec("5000") }]).over.toFixed(2)).toBe("-4900.00");
    expect(plain(shareOut("100", bills, [{ id: "a", amount: toDec("0") }]).shares)).toEqual({});
  });
});

describe("shareProblem", () => {
  const of = (entries: Record<string, string>) => new Map(Object.entries(entries).map(([id, amount]) => [id, toDec(amount)]));
  const paid = { amount: "10000", tds: "0", discount: "0" };

  it("accepts what fits", () => {
    expect(shareProblem(paid, of({ a: "10000" }), bills)).toBeNull();
    expect(shareProblem(paid, of({}), bills)).toBeNull();
    expect(shareProblem({ amount: "9800", tds: "150", discount: "50" }, of({ a: "10000" }), bills)).toBeNull();
  });

  it("refuses too much on a bill, an unknown bill, and more than there is", () => {
    expect(shareProblem({ ...paid, amount: "10000.01" }, of({ a: "10000.01" }), bills)).toBe("moreThanOpen");
    expect(shareProblem(paid, of({ x: "1" }), bills)).toBe("moreThanOpen");
    expect(shareProblem(paid, of({ a: "9000", b: "1000.01" }), bills)).toBe("moreThanMoney");
  });

  it("never lets TDS or a discount become an advance", () => {
    expect(shareProblem({ amount: "5000", tds: "200", discount: "0" }, of({}), bills)).toBe("deductionWithoutBill");
    expect(shareProblem({ amount: "5000", tds: "200", discount: "100" }, of({ a: "299.99" }), bills)).toBe("deductionWithoutBill");
    expect(shareProblem({ amount: "5000", tds: "200", discount: "100" }, of({ a: "300" }), bills)).toBeNull();
  });
});

describe("workOut", () => {
  const draft: Draft = { bills, picks: null, amount: "0", tds: "0", discount: "0", restIs: null };

  it("asks what the rest is when only a bit is missing", () => {
    const { short, ask } = workOut({ ...draft, amount: "9800" });
    expect(short.toFixed(2)).toBe("200.00");
    expect(ask).toBe(true);
    expect(workOut({ ...draft, amount: "5000" }).ask).toBe(false);
    expect(workOut({ ...draft, amount: "10000" }).ask).toBe(false);
    expect(workOut(draft).ask).toBe(false);
  });

  it("measures the bit by the whole bill, not by what is left of it", () => {
    // 45,000 in all, 20,000.50 left, 18,000 comes: the 2,000.50 can well be TDS.
    expect(workOut({ ...draft, picks: tick("b"), amount: "18000" }).ask).toBe(true);
  });

  it("closes the bills with TDS or a discount", () => {
    const tds = workOut({ ...draft, amount: "9800", restIs: "TDS" });
    expect(plain(tds.shares)).toEqual({ a: "10000.00" });
    expect([tds.tds, tds.discount, tds.over].map((value) => value.toFixed(2))).toEqual(["200.00", "0.00", "0.00"]);
    const both = workOut({ ...draft, picks: tick("a", "c"), amount: "39000", tds: "400", restIs: "DISCOUNT" });
    expect(plain(both.shares)).toEqual({ a: "10000.00", c: "30000.00" });
    expect([both.tds, both.discount].map((value) => value.toFixed(2))).toEqual(["400.00", "600.00"]);
  });

  it("forgets an answer that no longer fits the amount", () => {
    const { tds, shares } = workOut({ ...draft, amount: "4000", restIs: "TDS" });
    expect(tds.isZero()).toBe(true);
    expect(plain(shares)).toEqual({ a: "4000.00" });
  });

  it("lets typed amounts give way when the rest is TDS", () => {
    const { shares, over } = workOut({ ...draft, picks: [{ id: "a", amount: toDec("9500") }], amount: "9500", restIs: "TDS" });
    expect(plain(shares)).toEqual({ a: "10000.00" });
    expect(over.isZero()).toBe(true);
  });

  it("always leaves something the server accepts", () => {
    for (const amount of ["1", "9800", "10000", "29500", "30000.50", "58000", "60000.50", "99999.99"]) {
      for (const restIs of [null, "TDS", "DISCOUNT"] as const) {
        for (const picks of [null, tick("b"), tick("a", "c")]) {
          const { shares, tds, discount } = workOut({ ...draft, amount, restIs, picks });
          expect(shareProblem({ amount, tds, discount }, shares, bills), `${amount} ${restIs}`).toBeNull();
        }
      }
    }
  });
});

describe("ticksFrom", () => {
  const ticks = (now: { id: string; amount: string }[], money = "15000") => ticksFrom(money, bills, now).map(({ id, amount }) => [id, amount?.toFixed(2) ?? null]);

  it("leaves amounts open that come out by themselves", () => {
    expect(ticks([{ id: "a", amount: "10000.00" }, { id: "b", amount: "5000.00" }])).toEqual([["a", null], ["b", null]]);
    // Without the first bill its money goes on the second.
    expect(plain(shareOut("15000", bills, [{ id: "b", amount: null }]).shares)).toEqual({ b: "15000.00" });
  });

  it("keeps amounts somebody chose", () => {
    expect(ticks([{ id: "a", amount: "4000.00" }, { id: "b", amount: "11000.00" }])).toEqual([["a", "4000.00"], ["b", "11000.00"]]);
    expect(ticks([])).toEqual([]);
  });
});

describe("shareHeld", () => {
  it("puts the oldest money on the oldest bills", () => {
    const used = shareHeld([{ id: "p", free: "12000" }, { id: "q", free: "50000" }], bills);
    expect(used.map(({ paymentId, invoiceId, amount }) => [paymentId, invoiceId, amount.toFixed(2)])).toEqual([
      ["p", "a", "10000.00"],
      ["p", "b", "2000.00"],
      ["q", "b", "18000.50"],
      ["q", "c", "30000.00"],
    ]);
    expect(shareHeld([], bills)).toEqual([]);
  });
});
