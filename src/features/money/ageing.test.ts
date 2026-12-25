import { describe, expect, it } from "vitest";
import { addDays, parseISODate } from "@/lib/dates";
import { ageOf, ageStarts, askFor, buyerHas } from "./ageing";

const today = parseISODate("2026-12-25")!;
const ago = (days: number) => addDays(today, -days);

describe("ageOf", () => {
  it("changes after 30, 60 and 90 days", () => {
    const days = [0, 30, 31, 60, 61, 90, 91, 400];
    expect(days.map((day) => ageOf(ago(day), today))).toEqual(["30", "30", "60", "60", "90", "90", "old", "old"]);
  });

  it("says the same as the days given to the database", () => {
    const [first, second, third] = ageStarts(today);
    for (let day = 0; day < 120; day++) {
      const date = ago(day);
      const age = date >= first ? "30" : date >= second ? "60" : date >= third ? "90" : "old";
      expect(age).toBe(ageOf(date, today));
    }
  });
});

describe("askFor", () => {
  const bill = (id: string, due: number, balanceDue: string) => ({ id, dueDate: ago(due), balanceDue });

  it("asks only for what is overdue", () => {
    const wanted = askFor([bill("a", -10, "90000"), bill("b", 3, "20000.25"), bill("c", 40, "30000")], today)!;
    expect(wanted.bills.map(({ id }) => id)).toEqual(["c", "b"]);
    expect(wanted.amount.toFixed(2)).toBe("50000.25");
    expect(wanted.dueDate).toEqual(ago(40));
    expect(wanted.overdue).toBe(true);
  });

  it("asks for everything when nothing is overdue, and names the next day", () => {
    const wanted = askFor([bill("a", -10, "90000"), bill("b", 0, "500")], today)!;
    expect(wanted.bills.map(({ id }) => id)).toEqual(["b", "a"]);
    expect(wanted.amount.toFixed(2)).toBe("90500.00");
    expect(wanted.dueDate).toEqual(today);
    expect(wanted.overdue).toBe(false);
  });

  it("has nothing to ask without open bills", () => expect(askFor([], today)).toBeNull());
});

describe("buyerHas", () => {
  it("knows old bills, and invoices that were given", () => {
    expect(buyerHas({ kind: "OPENING_BALANCE", givenAt: null })).toBe(true);
    expect(buyerHas({ kind: "TAX_INVOICE", givenAt: null })).toBe(false);
    expect(buyerHas({ kind: "TAX_INVOICE", givenAt: today })).toBe(true);
  });
});
