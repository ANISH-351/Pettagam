import { describe, expect, it } from "vitest";
import { byCheque, canChange, daysOverdue, fromEarlierMonth, invoiceState } from "./status";

const day = (text: string) => new Date(`${text}T00:00:00Z`);
const today = day("2026-12-25");
const invoice = (values: Partial<Parameters<typeof invoiceState>[0]> = {}) => ({
  status: "ISSUED" as const, amountPaid: "0", balanceDue: "100.00", dueDate: today, allocations: [], ...values,
});

describe("invoiceState", () => {
  it("goes by what is left, then by the due date", () => {
    expect(invoiceState(invoice(), today)).toBe("UNPAID");
    expect(invoiceState(invoice({ amountPaid: "40" }), today)).toBe("PART_PAID");
    expect(invoiceState(invoice({ dueDate: day("2026-12-24") }), today)).toBe("OVERDUE");
    expect(invoiceState(invoice({ amountPaid: "40", dueDate: day("2026-12-24") }), today)).toBe("OVERDUE");
    expect(invoiceState(invoice({ balanceDue: "0.00", dueDate: day("2026-01-01") }), today)).toBe("PAID");
    expect(invoiceState(invoice({ status: "CANCELLED", dueDate: day("2026-01-01") }), today)).toBe("CANCELLED");
  });
  it("isn't paid while a cheque on it hasn't cleared", () => {
    const allocations = [
      { amount: "60.10", payment: { status: "CLEARED" as const } },
      { amount: "39.90", payment: { status: "PENDING" as const } },
    ];
    expect(byCheque({ allocations }).toFixed(2)).toBe("39.90");
    expect(invoiceState(invoice({ balanceDue: "0", amountPaid: "100", allocations }), today)).toBe("CHEQUE");
    expect(invoiceState(invoice({ balanceDue: "0", amountPaid: "100", allocations: allocations.slice(0, 1) }), today)).toBe("PAID");
    // While something else is open, that is what counts.
    expect(invoiceState(invoice({ balanceDue: "10", amountPaid: "90", allocations }), today)).toBe("PART_PAID");
    expect(invoiceState(invoice({ balanceDue: "10", amountPaid: "90", allocations, dueDate: day("2026-12-24") }), today)).toBe("OVERDUE");
  });
  it("counts the days from the day after the due date", () => {
    expect(daysOverdue(invoice(), today)).toBe(0);
    expect(daysOverdue(invoice({ dueDate: day("2026-12-13") }), today)).toBe(12);
    expect(daysOverdue(invoice({ dueDate: day("2026-12-13"), balanceDue: "0" }), today)).toBe(0);
  });
});

describe("canChange", () => {
  const own = { kind: "TAX_INVOICE" as const, status: "ISSUED" as const, givenAt: null, amountPaid: "50" };
  it("our own invoice until the buyer has it, an old bill until money is on it", () => {
    expect(canChange(own)).toBe(true);
    expect(canChange({ ...own, givenAt: today })).toBe(false);
    expect(canChange({ ...own, status: "CANCELLED" })).toBe(false);
    expect(canChange({ ...own, kind: "OPENING_BALANCE" })).toBe(false);
    expect(canChange({ ...own, kind: "OPENING_BALANCE", amountPaid: "0.00" })).toBe(true);
  });
});

it("fromEarlierMonth", () => {
  expect(fromEarlierMonth(day("2026-12-01"), today)).toBe(false);
  expect(fromEarlierMonth(day("2026-11-30"), today)).toBe(true);
  expect(fromEarlierMonth(day("2025-12-25"), today)).toBe(true);
});
