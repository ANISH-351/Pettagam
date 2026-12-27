import { describe, expect, it } from "vitest";
import { homeFor } from "./cards";

describe("who sees what on Home", () => {
  it("as approved", () => {
    expect(homeFor("OWNER")).toEqual({
      money: ["receive", "overdue", "received"],
      counts: ["orders", "followUps", "quotes"],
      lists: ["overdue", "followUps", "orders"],
      owner: true,
    });
    expect(homeFor("SALES")).toEqual({ money: [], counts: ["followUps", "quotes", "enquiries"], lists: ["followUps", "orders"], owner: false });
    expect(homeFor("ACCOUNTS")).toEqual({
      money: ["receive", "overdue", "received"],
      counts: ["cheques", "followUps"],
      lists: ["overdue", "cheques", "followUps"],
      owner: false,
    });
    expect(homeFor("SUPERVISOR")).toEqual({ money: [], counts: ["orders", "lateOrders", "weekOrders"], lists: ["orders"], owner: false });
  });
});
