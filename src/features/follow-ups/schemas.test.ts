import { describe, expect, it } from "vitest";
import { parseISODate } from "@/lib/dates";
import { fieldErrorsOf } from "@/lib/validation";
import { doneSchema, followUpSchema, notNeededSchema } from "./schemas";

const today = parseISODate("2026-12-24")!;
const errorsOf = (result: { success: boolean; error?: unknown }) =>
  result.success ? {} : fieldErrorsOf(result.error as Parameters<typeof fieldErrorsOf>[0]);

describe("the follow-up form", () => {
  it("needs something to do and a day from today on", () => {
    expect(followUpSchema(today).parse({ note: " Call ", dueDate: "2026-12-24" })).toEqual({ note: "Call", dueDate: today });
    expect(errorsOf(followUpSchema(today).safeParse({ note: "  ", dueDate: "" }))).toEqual({ note: "required", dueDate: "pickDay" });
    expect(errorsOf(followUpSchema(today).safeParse({ note: "x", dueDate: "2026-12-23" }))).toEqual({ dueDate: "dayInPast" });
    expect(errorsOf(followUpSchema(today).safeParse({ note: "x", dueDate: "2026-02-31" }))).toEqual({ dueDate: "pickDay" });
    expect(errorsOf(followUpSchema(today).safeParse({ note: "x", dueDate: "2062-12-24" })).dueDate).toMatch(/^dayTooFar/);
  });

  it("lets a late one keep its day when only the text changes", () => {
    const old = parseISODate("2026-12-20")!;
    expect(followUpSchema(today, old).parse({ note: "x", dueDate: "2026-12-20" }).dueDate).toEqual(old);
    expect(errorsOf(followUpSchema(today, old).safeParse({ note: "x", dueDate: "2026-12-21" }))).toEqual({ dueDate: "dayInPast" });
  });
});

describe("marking one done", () => {
  it("asks what happened, and reports every missing field at once", () => {
    expect(errorsOf(doneSchema(today, false).safeParse({ outcome: "", nextDate: "", nextNote: "" }))).toEqual({ outcome: "required" });
    expect(errorsOf(doneSchema(today, true).safeParse({ outcome: "", nextDate: "2026-12-01", nextNote: "" }))).toEqual({
      outcome: "required",
      nextDate: "dayInPast",
      nextNote: "required",
    });
  });

  it("needs no next follow-up", () => {
    expect(doneSchema(today, false).parse({ outcome: "No answer", nextDate: "", nextNote: "" }).nextDate).toBeNull();
    expect(doneSchema(today, true).parse({ outcome: "No answer", nextDate: "2026-12-25", nextNote: "Call" }).nextDate).toEqual(
      parseISODate("2026-12-25"),
    );
  });

  it("asks why one isn't needed", () => {
    expect(notNeededSchema.safeParse({ reason: " " }).success).toBe(false);
  });
});
