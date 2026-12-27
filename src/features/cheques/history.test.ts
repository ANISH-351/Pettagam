import { describe, expect, it } from "vitest";
import { parseISODate } from "@/lib/dates";
import { BACK_ACTION, readPast, STEP_ACTION, stepMeta, type Standing } from "./history";

const day = (text: string) => parseISODate(text) as Date;
const NEW: Standing = { status: "RECEIVED", depositedOn: null, clearedOn: null, bouncedOn: null, bounceReason: null };
const THERE: Standing = { ...NEW, status: "DEPOSITED", depositedOn: day("2026-12-20") };
const BACK: Standing = { ...THERE, status: "BOUNCED", bouncedOn: day("2026-12-22"), bounceReason: "Not enough money" };

// Through JSON, as the database keeps it.
const entry = (action: string, meta: Parameters<typeof stepMeta>[0]) => ({ action, meta: JSON.parse(JSON.stringify(stepMeta(meta))) });
const deposited = entry(STEP_ACTION, { before: NEW });
const bounced = entry(STEP_ACTION, { before: THERE, bills: [{ id: "a", amount: "100.00" }], followUp: "f1" });
const again = entry(STEP_ACTION, { before: BACK, followUp: "f1" });

describe("the past of a cheque", () => {
  it("knows what there was before the last step", () => {
    expect(readPast([])).toEqual({ last: null, bills: [] });
    expect(readPast([deposited]).last).toEqual({ before: NEW, followUp: null });
    expect(readPast([deposited, bounced])).toEqual({ last: { before: THERE, followUp: "f1" }, bills: [{ id: "a", amount: "100.00" }] });
    expect(readPast([deposited, bounced, again]).last?.before).toEqual(BACK);
  });

  it("goes back one step after the other", () => {
    const back = entry(BACK_ACTION, {});
    expect(readPast([deposited, bounced, back]).last?.before).toEqual(NEW);
    expect(readPast([deposited, bounced, back, back]).last).toBeNull();
    expect(readPast([deposited, back, deposited]).last?.before).toEqual(NEW);
  });

  it("remembers the bills of the last time it stopped counting", () => {
    const backToBounced = entry(BACK_ACTION, { bills: [{ id: "b", amount: "70.00" }] });
    expect(readPast([deposited, bounced, again]).bills).toEqual([{ id: "a", amount: "100.00" }]);
    expect(readPast([deposited, bounced, again, backToBounced])).toEqual({
      last: { before: THERE, followUp: "f1" },
      bills: [{ id: "b", amount: "70.00" }],
    });
  });

  it("isn't confused by entries it can't read", () => {
    expect(readPast([{ action: STEP_ACTION, meta: null }])).toEqual({ last: null, bills: [] });
    expect(readPast([{ action: STEP_ACTION, meta: { before: "x" } }]).last).toBeNull();
  });
});
