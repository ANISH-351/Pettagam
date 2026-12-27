import { expect, it } from "vitest";
import { setupOf } from "./setup";

type Has = Parameters<typeof setupOf>[0];
const NOTHING: Has = { address: null, item: false, customer: false, quotation: false };
const ticks = (has: Partial<Has>) => setupOf({ ...NOTHING, ...has })?.map(({ done }) => done);

it("the first steps get their ticks one by one, and go once all are done", () => {
  expect(ticks({})).toEqual([false, false, false, false]);
  expect(ticks({ address: "  " })).toEqual([false, false, false, false]);
  expect(ticks({ address: "14, Kumaran Road", customer: true })).toEqual([true, false, true, false]);
  expect(setupOf({ address: "14, Kumaran Road", item: true, customer: true, quotation: true })).toBeNull();
});
