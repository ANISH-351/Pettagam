import { describe, expect, it } from "vitest";
import { NO_CUSTOMER, resolveCustomer, type SameNumber } from "./same-number";

const annai = { id: "a", name: "Annai Garments", city: "Tiruppur", deleted: false };
const velan = { id: "v", name: "Velan Stores", city: "Erode", deleted: false };
const gone = { id: "g", name: "Old Shop", city: null, deleted: true };
const same = (...customers: SameNumber["customers"]): SameNumber => ({ customers, open: [] });
const ref = ({ id, name }: { id: string; name: string }) => ({ id, name });

describe("resolveCustomer", () => {
  it("links the only customer with this number, also when nobody was asked", () => {
    expect(resolveCustomer("", null, same(annai))).toEqual(ref(annai));
    expect(resolveCustomer("a", null, same(annai))).toEqual(ref(annai));
  });

  it("asks when several customers share the number", () => {
    expect(resolveCustomer("", null, same(annai, velan))).toBe("ask");
    expect(resolveCustomer("v", null, same(annai, velan))).toEqual(ref(velan));
  });

  it("links nobody for a new number, for “Someone else” and for a deleted customer", () => {
    expect(resolveCustomer("", null, same())).toBeNull();
    expect(resolveCustomer(NO_CUSTOMER, null, same(annai))).toBeNull();
    expect(resolveCustomer("", null, same(gone))).toBeNull();
    expect(resolveCustomer("g", null, same(gone))).toBeNull();
  });

  it("ignores a customer the number doesn't belong to", () => {
    expect(resolveCustomer("someone-elses-id", null, same())).toBeNull();
    expect(resolveCustomer("v", null, same(annai))).toEqual(ref(annai));
  });

  it("keeps the customer it is already linked to, unless another answer is picked", () => {
    expect(resolveCustomer("", ref(velan), same(annai))).toEqual(ref(velan));
    expect(resolveCustomer("a", ref(velan), same(annai))).toEqual(ref(annai));
    expect(resolveCustomer(NO_CUSTOMER, ref(velan), same())).toBeNull();
  });
});
