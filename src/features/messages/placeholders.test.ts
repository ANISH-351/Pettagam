import { describe, expect, it } from "vitest";
import en from "../../../messages/en.json";
import ta from "../../../messages/ta.json";
import { EXTRA, fillTemplate, PLACEHOLDERS, TEMPLATE_KEYS, templateProblem } from "./placeholders";

const values = {
  customer_name: "Ravi",
  number: "QT-2627-0001",
  amount: "₹1,23,456.00",
  valid_until: "08-01-2027",
  link: "https://example.test/p/abc",
  company_name: "Sri Valli",
};

describe("fillTemplate", () => {
  it("fills every placeholder, also twice and with spaces inside", () => {
    expect(fillTemplate("QUOTATION_SEND", "{number}: { amount }, {number}", values)).toBe("QT-2627-0001: ₹1,23,456.00, QT-2627-0001");
  });

  it("leaves what it doesn't know, and what a name brings along", () => {
    expect(fillTemplate("QUOTATION_SEND", "{nope} {}", values)).toBe("{nope} {}");
    expect(fillTemplate("QUOTATION_SEND", "{toString}", values)).toBe("{toString}");
    expect(fillTemplate("QUOTATION_SEND", "{customer_name}", { ...values, customer_name: "$& {link}" })).toBe("$& {link}");
  });
});

describe("templateProblem", () => {
  it("wants the link, and only words the app can fill", () => {
    expect(templateProblem("QUOTATION_SEND", "Here: {link}")).toBeNull();
    expect(templateProblem("QUOTATION_SEND", "Hello {customer_name}")).toEqual({ kind: "noLink" });
    expect(templateProblem("QUOTATION_SEND", "{link} {due_date}")).toEqual({ kind: "unknown", placeholder: "{due_date}" });
    expect(templateProblem("INVOICE_SEND", "{link} {due_date}")).toBeNull();
    expect(templateProblem("INVOICE_SEND", "{link} {valid_until}")).toEqual({ kind: "unknown", placeholder: "{valid_until}" });
    expect(templateProblem("QUOTATION_SEND", "{link} {}")).toEqual({ kind: "unknown", placeholder: "{}" });
  });

  it("takes either link in a reminder", () => {
    expect(templateProblem("PAYMENT_REMINDER", "{amount}: {upi_link}")).toBeNull();
    expect(templateProblem("PAYMENT_REMINDER", "{amount}: {link}")).toBeNull();
    expect(templateProblem("PAYMENT_REMINDER", "{amount}")).toEqual({ kind: "noLink" });
    expect(templateProblem("INVOICE_SEND", "{upi_link}")).toEqual({ kind: "unknown", placeholder: "{upi_link}" });
  });

  it("wants no link in the summary, which goes to the owner", () => {
    expect(templateProblem("DAILY_SUMMARY", "{received}")).toBeNull();
    expect(templateProblem("DAILY_SUMMARY", "{link}")).toEqual({ kind: "unknown", placeholder: "{link}" });
  });

  it("the texts the app starts with are fine and use every placeholder", () => {
    for (const messages of [en, ta]) {
      for (const key of TEMPLATE_KEYS) {
        const text = messages.messageTemplates[key];
        expect(templateProblem(key, text)).toBeNull();
        for (const name of PLACEHOLDERS[key]) if (!EXTRA.includes(name)) expect(text).toContain(`{${name}}`);
      }
    }
  });
});
