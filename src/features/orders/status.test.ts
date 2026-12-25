import { describe, expect, it } from "vitest";
import { parseISODate } from "@/lib/dates";
import { canMove, customerIsFixed, daysLate, isOpen, lastDayOfWeek, liveOrder, nextStep, otherSteps } from "./status";

const day = (text: string) => parseISODate(text)!;
const today = day("2026-12-25");

describe("the steps of an order", () => {
  it("offers the next step first and all others beside it", () => {
    expect(nextStep("CONFIRMED")).toBe("IN_PROGRESS");
    expect(otherSteps("CONFIRMED")).toEqual(["READY", "DISPATCHED", "COMPLETED"]);
    expect(nextStep("READY")).toBe("DISPATCHED");
    expect(otherSteps("READY")).toEqual(["CONFIRMED", "IN_PROGRESS", "COMPLETED"]);
    expect(nextStep("COMPLETED")).toBeNull();
    expect(otherSteps("COMPLETED")).toEqual(["CONFIRMED", "IN_PROGRESS", "READY", "DISPATCHED"]);
  });

  it("goes nowhere from Cancelled, and never to Cancelled", () => {
    expect(nextStep("CANCELLED")).toBeNull();
    expect(otherSteps("CANCELLED")).toEqual([]);
    expect(canMove("CANCELLED", "CONFIRMED")).toBe(false);
    expect(canMove("CONFIRMED", "CANCELLED")).toBe(false);
    expect(canMove("CONFIRMED", "CONFIRMED")).toBe(false);
    expect(canMove("CONFIRMED", "nonsense")).toBe(false);
    expect(canMove("DISPATCHED", "READY")).toBe(true);
  });

  it("is open until the goods have left", () => {
    expect((["CONFIRMED", "IN_PROGRESS", "READY", "DISPATCHED", "COMPLETED", "CANCELLED"] as const).filter(isOpen)).toEqual([
      "CONFIRMED",
      "IN_PROGRESS",
      "READY",
    ]);
  });
});

describe("late", () => {
  const late = (status: Parameters<typeof daysLate>[0]["status"], date: string | null) =>
    daysLate({ status, deliveryDate: date === null ? null : day(date) }, today);

  it("starts on the day after the delivery date", () => {
    expect(late("IN_PROGRESS", "2026-12-26")).toBe(0);
    expect(late("IN_PROGRESS", "2026-12-25")).toBe(0);
    expect(late("IN_PROGRESS", "2026-12-24")).toBe(1);
    expect(late("READY", "2026-12-15")).toBe(10);
    expect(late("CONFIRMED", null)).toBe(0);
  });

  it("ends when the goods have left or the order is cancelled", () => {
    expect(late("DISPATCHED", "2026-12-15")).toBe(0);
    expect(late("COMPLETED", "2026-12-15")).toBe(0);
    expect(late("CANCELLED", "2026-12-15")).toBe(0);
  });

  it("counts seven days as a week, today included", () => {
    expect(lastDayOfWeek(today)).toEqual(day("2026-12-31"));
  });
});

describe("what hangs on an order", () => {
  it("keeps the customer once something depends on them", () => {
    const fresh = { status: "CONFIRMED", quotationId: null, hasReceipts: false, billed: false } as const;
    expect(customerIsFixed(fresh)).toBe(false);
    expect(customerIsFixed({ ...fresh, status: "IN_PROGRESS" })).toBe(true);
    expect(customerIsFixed({ ...fresh, quotationId: "q" })).toBe(true);
    expect(customerIsFixed({ ...fresh, hasReceipts: true })).toBe(true);
    expect(customerIsFixed({ ...fresh, billed: true })).toBe(true);
  });

  it("finds the order of a quotation, without cancelled ones", () => {
    expect(liveOrder([])).toBeNull();
    expect(liveOrder([{ status: "CANCELLED" }])).toBeNull();
    expect(liveOrder([{ status: "CANCELLED" }, { status: "COMPLETED" }])).toEqual({ status: "COMPLETED" });
  });
});
