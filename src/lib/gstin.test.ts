import { describe, expect, it } from "vitest";
import { cleanGstin, gstinCheckChar, gstinProblem, isValidGstin, stateCodeFromGstin } from "./gstin";

describe("GSTIN", () => {
  it("accepts a valid GSTIN", () => {
    expect(isValidGstin("27AAPFU0939F1ZV")).toBe(true);
    expect(stateCodeFromGstin("27AAPFU0939F1ZV")).toBe("27");
  });

  it("works out the check character", () => {
    expect(gstinCheckChar("27AAPFU0939F1Z")).toBe("V");
  });

  it("catches a typo through the checksum", () => {
    expect(gstinProblem("27AAPFU0939F1ZW")).toBe("checksum");
    expect(gstinProblem("27AAPFU0939F2ZV")).toBe("checksum");
  });

  it("checks the format and the state code", () => {
    expect(gstinProblem("27AAPFU0939F1Z")).toBe("format");
    expect(gstinProblem("27aapfu0939f1zv")).toBe("format");
    const badState = "99AAPFU0939F1Z";
    expect(gstinProblem(badState + gstinCheckChar(badState))).toBe("state");
  });

  it("cleans what people type", () => {
    expect(cleanGstin(" 27aapfu 0939f1zv ")).toBe("27AAPFU0939F1ZV");
  });

  it("gives no state for an invalid GSTIN", () => {
    expect(stateCodeFromGstin("27AAPFU0939F1ZW")).toBeNull();
  });
});
