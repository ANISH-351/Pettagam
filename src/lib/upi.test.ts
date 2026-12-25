import { describe, expect, it } from "vitest";
import { aboveUpiLimit, upiAddress } from "./upi";

const seller = { upiId: "srivalli@okhdfcbank", name: "Sri Valli Knit Fashions" };

describe("upiAddress", () => {
  it("names who, how much and what for", () => {
    expect(upiAddress({ ...seller, amount: "35503", note: "INV-2627-0008" })).toBe(
      "upi://pay?pa=srivalli@okhdfcbank&pn=Sri%20Valli%20Knit%20Fashions&am=35503.00&cu=INR&tn=INV-2627-0008",
    );
  });

  it("leaves the amount for the payer to type", () => {
    expect(upiAddress(seller)).toBe("upi://pay?pa=srivalli@okhdfcbank&pn=Sri%20Valli%20Knit%20Fashions&cu=INR");
    expect(upiAddress({ ...seller, amount: "0" })).not.toContain("am=");
  });

  it("can't be broken by signs in a name", () => {
    const address = upiAddress({ upiId: "a@b", name: "A & B = 100% Co?", amount: "1", note: "Bill #7 & more" });
    expect(address).toBe("upi://pay?pa=a@b&pn=A%20%26%20B%20%3D%20100%25%20Co%3F&am=1.00&cu=INR&tn=Bill%207%20more");
    const read = new URL(address).searchParams;
    expect([read.get("pn"), read.get("tn")]).toEqual(["A & B = 100% Co?", "Bill 7 more"]);
  });

  it("writes a Tamil name, and leaves out a note it can't write", () => {
    const address = upiAddress({ upiId: "a@b", name: "வள்ளி", note: "பவானி" });
    expect(new URL(address).searchParams.get("pn")).toBe("வள்ளி");
    expect(address).not.toContain("tn=");
  });

  it("keeps the note short", () => {
    expect(new URL(upiAddress({ ...seller, note: "x".repeat(80) })).searchParams.get("tn")).toHaveLength(50);
  });
});

describe("aboveUpiLimit", () => {
  it("starts above one lakh", () => {
    expect(aboveUpiLimit("100000.00")).toBe(false);
    expect(aboveUpiLimit("100000.01")).toBe(true);
  });
});
