import { describe, expect, it } from "vitest";
import { formatAmount, formatMoney, parseAmount, roundMoney, toDec } from "./money";

describe("formatMoney", () => {
  it("uses the ₹ sign and Indian grouping", () => {
    expect(formatMoney(123456)).toBe("₹1,23,456.00");
    expect(formatMoney("12345678.5")).toBe("₹1,23,45,678.50");
    expect(formatMoney(0)).toBe("₹0.00");
  });

  it("rounds half up to the paisa", () => {
    expect(formatMoney("1234567.895")).toBe("₹12,34,567.90");
    expect(formatMoney("1234567.894")).toBe("₹12,34,567.89");
  });

  it("treats empty values as zero", () => {
    expect(formatMoney(null)).toBe("₹0.00");
    expect(formatMoney(undefined)).toBe("₹0.00");
  });

  it("formats without the sign too", () => {
    expect(formatAmount("98765.4")).toBe("98,765.40");
  });

  it("formats negative amounts", () => {
    expect(formatMoney(-500)).toBe("-₹500.00");
  });
});

describe("decimal maths", () => {
  it("never shows float errors", () => {
    expect(toDec("0.1").plus("0.2").toString()).toBe("0.3");
    expect(roundMoney(toDec("2.675")).toFixed(2)).toBe("2.68");
  });

  it("accepts Prisma-style Decimal objects", () => {
    const prismaLike = { toString: () => "1500.50" };
    expect(toDec(prismaLike).toFixed(2)).toBe("1500.50");
  });
});

describe("parseAmount", () => {
  it("reads amounts the way people type them", () => {
    expect(parseAmount("₹ 1,23,456.50")?.toFixed(2)).toBe("123456.50");
    expect(parseAmount("500")?.toFixed(2)).toBe("500.00");
  });

  it("rejects bad input", () => {
    expect(parseAmount("12.345")).toBeNull();
    expect(parseAmount("-5")).toBeNull();
    expect(parseAmount("abc")).toBeNull();
    expect(parseAmount("")).toBeNull();
  });
});
