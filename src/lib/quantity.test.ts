import { describe, expect, it } from "vitest";
import { formatQty, readQty } from "./quantity";

const read = (text: string, unit: Parameters<typeof readQty>[1] = "PCS") => {
  const result = readQty(text, unit);
  return "qty" in result ? result.qty.toString() : result.problem;
};

describe("readQty", () => {
  it("reads what people type", () => {
    expect(read("500")).toBe("500");
    expect(read(" 1,20,000 ")).toBe("120000");
    expect(read("500.0")).toBe("500");
    expect(read("12.5", "KGS")).toBe("12.5");
    expect(read("0.125", "MTR")).toBe("0.125");
    expect(read("2.5", "DOZ")).toBe("2.5");
  });

  it("pieces, bags and rolls are whole", () => {
    for (const unit of ["PCS", "BAG", "ROL"] as const) expect(read("1.5", unit)).toBe("wholeNumber");
  });

  it("says what is wrong", () => {
    expect(read("")).toBe("required");
    expect(read("many")).toBe("invalidQty");
    expect(read("-5")).toBe("invalidQty");
    expect(read("1e5")).toBe("invalidQty");
    expect(read("0")).toBe("moreThanZero");
    expect(read("0.000", "KGS")).toBe("moreThanZero");
    expect(read("1.2345", "KGS")).toBe("qtyDecimals");
    expect(read("1000000000")).toBe("qtyTooLarge");
  });
});

describe("formatQty", () => {
  it("groups the Indian way and drops empty decimals", () => {
    expect(formatQty("120000.000")).toBe("1,20,000");
    expect(formatQty("12.500")).toBe("12.5");
    expect(formatQty("0.125")).toBe("0.125");
    expect(formatQty("999999999.999")).toBe("99,99,99,999.999");
  });
});
