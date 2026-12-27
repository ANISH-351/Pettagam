import { describe, expect, it } from "vitest";
import en from "../../../messages/en.json";
import { fillTemplate } from "@/features/messages/placeholders";
import { toDec } from "@/lib/money";
import { quotesSent, readSummaryDay, receivedOf, summaryHref, summaryValues, whichDay } from "./summary";

const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

describe("which day", () => {
  it("is today, or yesterday when asked for", () => {
    expect([undefined, "yesterday", "tomorrow", ["yesterday"]].map(readSummaryDay)).toEqual(["today", "yesterday", "today", "today"]);
    expect([summaryHref(), summaryHref("yesterday")]).toEqual(["/summary", "/summary?day=yesterday"]);
  });

  it("follows the date on the screen over midnight", () => {
    const today = day("2027-01-01");
    expect(whichDay("2027-01-01", today)).toBe("today");
    expect(whichDay("2026-12-31", today)).toBe("yesterday");
    for (const other of ["2026-12-30", "2027-01-02", "", "31-12-2026"]) expect(whichDay(other, today)).toBeNull();
  });
});

describe("the numbers", () => {
  it("count a quotation once, with its last version", () => {
    const sent = quotesSent([
      { quotationId: "a", revision: 1, grandTotal: "100.10" },
      { quotationId: "b", revision: 1, grandTotal: "50.20" },
      { quotationId: "a", revision: 2, grandTotal: "80.10" },
    ]);
    expect([sent.count, sent.value.toFixed(2)]).toEqual([2, "130.30"]);
    expect(quotesSent([]).count).toBe(0);
  });

  it("add up the money, and leave out how nobody paid", () => {
    const { received, byMode } = receivedOf([
      { mode: "CHEQUE", amount: "10000" },
      { mode: "CASH", amount: "0.10" },
      { mode: "CASH", amount: "0.20" },
    ]);
    expect(received.toFixed(2)).toBe("10000.30");
    expect(byMode.map(({ mode, amount }) => `${mode} ${amount.toFixed(2)}`)).toEqual(["CASH 0.30", "CHEQUE 10000.00"]);
  });

  it("stand in the message", () => {
    const summary = {
      enquiries: 3,
      quotes: { count: 1, value: toDec("114660") },
      orders: { count: 0, value: toDec(0), toCheck: 0 },
      ...receivedOf([{ mode: "UPI", amount: "121573" }]),
      chequesWaiting: toDec(0),
      pending: toDec("312571"),
      overdue: toDec("245831"),
    };
    expect(fillTemplate("DAILY_SUMMARY", en.messageTemplates.DAILY_SUMMARY, summaryValues(summary, day("2026-12-26"), "Sri Valli"))).toBe(
      [
        "Sri Valli, 26-12-2026",
        "New enquiries: 3",
        "Quotations sent: 1 (₹1,14,660.00)",
        "Orders: 0 (₹0.00)",
        "Money received: ₹1,21,573.00",
        "Money to receive: ₹3,12,571.00, of it overdue ₹2,45,831.00",
      ].join("\n"),
    );
  });
});
