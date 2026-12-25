import { describe, expect, it } from "vitest";
import en from "../../messages/en.json";
import ta from "../../messages/ta.json";
import { isUnit, unitFromText, UNITS } from "./units";

describe("unitFromText", () => {
  it.each([
    ["pcs", "PCS"], ["Nos.", "PCS"], ["PIECES", "PCS"], ["PCS-PIECES", "PCS"], ["NOS-NUMBERS", "PCS"],
    ["Kgs", "KGS"], ["K.G.", "KGS"], ["KGS-KILOGRAMS", "KGS"], ["Mtrs", "MTR"], ["metres", "MTR"],
    ["Dozen", "DOZ"], ["Dz", "DOZ"], ["bags", "BAG"], ["Roll", "ROL"], ["பீஸ்", "PCS"], ["கிலோ", "KGS"],
    ["Box", null], ["Set", null], ["Pair", null], ["PCS-KGS", null], ["", null],
    ["MTS", null], ["MT", null], // tonnes in GST, metres to some: not ours to guess
  ])("%s → %s", (text, unit) => {
    expect(unitFromText(text)).toBe(unit);
  });

  it("reads back the labels we show ourselves, in both languages", () => {
    for (const unit of UNITS) {
      expect(unitFromText(en.units[unit])).toBe(unit);
      expect(unitFromText(ta.units[unit])).toBe(unit);
    }
  });
});

it("knows its own codes", () => {
  expect([isUnit("PCS"), isUnit("pcs"), isUnit("SET"), isUnit(null)]).toEqual([true, false, false, false]);
});
