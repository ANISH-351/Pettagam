import { describe, expect, it } from "vitest";
import { canBeGiven, visibleTo } from "./scope";

describe("whose follow-ups someone sees", () => {
  it("is everyone's for the owner and only their own for staff", () => {
    expect(visibleTo({ id: "o", role: "OWNER" })).toEqual({});
    expect(visibleTo({ id: "s", role: "SALES" })).toEqual({ assignedToId: "s" });
  });

  it("never includes an enquiry's follow-up for someone who can't open enquiries", () => {
    expect(visibleTo({ id: "a", role: "ACCOUNTS" })).toEqual({ assignedToId: "a", enquiryId: null });
    expect(visibleTo({ id: "v", role: "SUPERVISOR" })).toEqual({ assignedToId: "v", enquiryId: null });
  });
});

describe("who can be given a follow-up", () => {
  it("a quotation's can go to everyone who may see quotations and have follow-ups", () => {
    expect(["OWNER", "SALES", "ACCOUNTS", "SUPERVISOR"].map((role) => canBeGiven(role as "OWNER", "quotation"))).toEqual([
      true,
      true,
      true,
      false,
    ]);
  });

  it("depends on what it is about", () => {
    expect(["OWNER", "SALES", "ACCOUNTS", "SUPERVISOR"].map((role) => canBeGiven(role as "OWNER", "customer"))).toEqual([
      true,
      true,
      true,
      false,
    ]);
    expect(["OWNER", "SALES", "ACCOUNTS", "SUPERVISOR"].map((role) => canBeGiven(role as "OWNER", "enquiry"))).toEqual([
      true,
      true,
      false,
      false,
    ]);
  });
});
