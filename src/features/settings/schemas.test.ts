import { describe, expect, it } from "vitest";
import { bankSchema, companySchema, documentsSchema, parseFollowUpDays } from "./schemas";

const documents = {
  quotationPrefix: "QT",
  orderPrefix: "SO",
  invoicePrefix: "INV",
  receiptPrefix: "RCT",
  nextNumber_QUOTATION: "1",
  nextNumber_ORDER: "1",
  nextNumber_INVOICE: "120",
  nextNumber_RECEIPT: "1",
  defaultCreditDays: "30",
  quoteValidityDays: "15",
  followUpDays: "2, 5",
  docLanguage: "EN",
  roundOffTotals: "on",
  quotationTerms: "Line one\r\nLine two",
  invoiceTerms: "",
};

describe("numbers & terms", () => {
  it("accepts good settings and cleans them up", () => {
    const data = documentsSchema.parse({ ...documents, invoicePrefix: " inv " });
    expect(data.invoicePrefix).toBe("INV");
    expect(data.nextNumber_INVOICE).toBe(120);
    expect(data.followUpDays).toBe("2,5");
    expect(data.roundOffTotals).toBe(true);
    expect(data.quotationTerms).toBe("Line one\nLine two");
    expect(data.invoiceTerms).toBeNull();
  });

  it("marks every prefix in a clash, so the one just changed is marked too", () => {
    const result = documentsSchema.safeParse({ ...documents, quotationPrefix: "SO" });
    expect(result.success).toBe(false);
    const marked = result.error?.issues.filter((issue) => issue.message === "duplicatePrefix").map((issue) => issue.path[0]);
    expect(marked).toEqual(["quotationPrefix", "orderPrefix"]);
  });

  it("reads follow-up days", () => {
    expect(parseFollowUpDays("")).toBe("");
    expect(parseFollowUpDays("5, 2, 2")).toBe("2,5");
    expect(parseFollowUpDays("0")).toBeNull();
    expect(parseFollowUpDays("1,2,3,4,5,6")).toBeNull();
    expect(parseFollowUpDays("two")).toBeNull();
  });
});

describe("company", () => {
  const company = {
    name: "Sri Valli Knit Fashions",
    address: "",
    city: "",
    pincode: "",
    stateCode: "33",
    gstin: "",
    phone: "",
    email: "",
  };

  it("takes the state from the GSTIN", () => {
    const data = companySchema.parse({ ...company, stateCode: "33", gstin: "27aapfu0939f1zv" });
    expect(data.gstin).toBe("27AAPFU0939F1ZV");
    expect(data.stateCode).toBe("27");
  });

  it("keeps the picked state when there is no GSTIN", () => {
    expect(companySchema.parse({ ...company, stateCode: "32" }).stateCode).toBe("32");
  });
});

describe("bank & UPI", () => {
  const bank = {
    bankName: "",
    bankAccountName: "",
    bankAccountNumber: "",
    bankIfsc: "",
    bankBranch: "",
    upiId: "",
    upiPayeeName: "",
    upiLinks: "",
  };

  it("upper-cases the IFSC and drops spaces from the account number", () => {
    const data = bankSchema.parse({ ...bank, bankIfsc: "sbin0001234", bankAccountNumber: "1234 5678 9012" });
    expect(data.bankIfsc).toBe("SBIN0001234");
    expect(data.bankAccountNumber).toBe("123456789012");
  });

  it("switches payment links on only with a UPI ID", () => {
    expect(bankSchema.parse({ ...bank, upiId: "sri@okaxis", upiLinks: "on" }).upiLinks).toBe(true);
    expect(bankSchema.parse({ ...bank, upiId: "", upiLinks: "on" }).upiLinks).toBe(false);
    expect(bankSchema.parse({ ...bank, upiId: "sri@okaxis", upiLinks: "" }).upiLinks).toBe(false);
  });

  it("rejects a short IFSC and a UPI ID without a bank", () => {
    const result = bankSchema.safeParse({ ...bank, bankIfsc: "SBIN123", upiId: "not a upi" });
    expect(result.error?.issues.map((issue) => [issue.path[0], issue.message])).toEqual([
      ["bankIfsc", "invalidIfsc"],
      ["upiId", "invalidUpi"],
    ]);
  });
});
