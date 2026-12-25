import { describe, expect, it } from "vitest";
import { formatPhone, localPart, normalizeIndianMobile, phoneDigits, whatsappLink, whatsappNumber } from "./phone";

describe("normalizeIndianMobile", () => {
  it.each([
    "9876543210",
    "98765 43210",
    "+91 98765 43210",
    "+91-98765-43210",
    "09876543210",
    "919876543210",
    "0091 9876543210",
    "(98765) 43210",
  ])("reads %s", (input) => {
    expect(normalizeIndianMobile(input)).toBe("+919876543210");
  });

  it.each(["12345", "5876543210", "98765432101", "+1 202 555 0123", "", "abcdefghij"])(
    "rejects %s",
    (input) => {
      expect(normalizeIndianMobile(input)).toBeNull();
    },
  );
});

describe("display and links", () => {
  it("formats for reading", () => {
    expect(formatPhone("+919876543210")).toBe("+91 98765 43210");
  });

  it("gives the local part for form fields", () => {
    expect(localPart("+919876543210")).toBe("9876543210");
    expect(localPart(null)).toBe("");
  });

  it("builds WhatsApp click-to-chat links", () => {
    expect(whatsappNumber("+919876543210")).toBe("919876543210");
    expect(whatsappLink("+919876543210", "Hi & bye")).toBe(
      "https://wa.me/919876543210?text=Hi%20%26%20bye",
    );
    expect(whatsappLink(null, "Hi")).toBe("https://wa.me/?text=Hi");
  });
});

describe("phoneDigits", () => {
  it("finds a typed number inside a stored one", () => {
    expect(phoneDigits("98765 43210")).toBe("9876543210");
    expect(phoneDigits("098765-43210")).toBe("9876543210");
    expect(phoneDigits("Kumar 432")).toBe("432");
  });

  it("ignores fewer than 3 digits", () => {
    expect(phoneDigits("T-shirt 42")).toBeNull();
    expect(phoneDigits("Kumar")).toBeNull();
  });
});
