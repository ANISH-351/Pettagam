import { describe, expect, it } from "vitest";
import { cleanPrefix, formatDocNumber, parseDocNumber, PREFIX_PATTERN } from "./numbering";
import { can } from "./permissions";

describe("document numbers", () => {
  it("pads to four digits", () => {
    expect(formatDocNumber("INV", "2627", 1)).toBe("INV-2627-0001");
    expect(formatDocNumber("QT", "2627", 42)).toBe("QT-2627-0042");
  });

  it("keeps counting past 9999 and stays inside GST's 16 characters", () => {
    const number = formatDocNumber("ABCDE", "2627", 12345);
    expect(number).toBe("ABCDE-2627-12345");
    expect(number.length).toBeLessThanOrEqual(16);
  });

  it("reads numbers back", () => {
    expect(parseDocNumber("RCT-2627-0105")).toEqual({ prefix: "RCT", financialYear: "2627", n: 105 });
    expect(parseDocNumber("random")).toBeNull();
  });

  it("checks prefixes", () => {
    expect(PREFIX_PATTERN.test("INV")).toBe(true);
    expect(PREFIX_PATTERN.test("SVK2")).toBe(true);
    expect(PREFIX_PATTERN.test("TOOLONG")).toBe(false);
    expect(PREFIX_PATTERN.test("2INV")).toBe(false);
    expect(PREFIX_PATTERN.test("IN-V")).toBe(false);
    expect(cleanPrefix(" inv ")).toBe("INV");
  });
});

describe("permissions", () => {
  it("lets only the owner manage settings and users", () => {
    expect(can("OWNER", "settings.manage")).toBe(true);
    expect(can("SALES", "settings.manage")).toBe(false);
    expect(can("ACCOUNTS", "users.manage")).toBe(false);
  });

  it("follows the role table", () => {
    expect(can("SUPERVISOR", "orders.manage")).toBe(true);
    expect(can("SUPERVISOR", "orders.viewPrices")).toBe(false);
    expect(can("ACCOUNTS", "invoices.manage")).toBe(true);
    expect(can("ACCOUNTS", "invoices.cancel")).toBe(false);
    expect(can("SALES", "customers.viewOutstanding")).toBe(true);
    expect(can("SALES", "payments.view")).toBe(false);
  });

  it("keeps the customer list from the Supervisor and imports with the owner", () => {
    expect(can("SUPERVISOR", "customers.view")).toBe(false);
    expect(can("ACCOUNTS", "customers.view")).toBe(true);
    expect(can("ACCOUNTS", "customers.edit")).toBe(false);
    expect(can("ACCOUNTS", "customers.editCredit")).toBe(true);
    expect(can("SALES", "customers.editCredit")).toBe(false);
    expect(can("SALES", "customers.import")).toBe(false);
    expect(can("OWNER", "customers.import")).toBe(true);
  });
});
