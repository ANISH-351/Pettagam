import { describe, expect, it } from "vitest";
import { normalizeLoginIdentifier, safeNextPath } from "./identifier";

describe("normalizeLoginIdentifier", () => {
  it("reads mobile numbers in any common form", () => {
    expect(normalizeLoginIdentifier(" 98765 43210 ")).toBe("+919876543210");
    expect(normalizeLoginIdentifier("+91-98765-43210")).toBe("+919876543210");
  });

  it("lower-cases emails", () => {
    expect(normalizeLoginIdentifier(" Owner@SriValli.IN ")).toBe("owner@srivalli.in");
  });

  it("rejects everything else", () => {
    expect(normalizeLoginIdentifier("12345")).toBeNull();
    expect(normalizeLoginIdentifier("not an email@")).toBeNull();
    expect(normalizeLoginIdentifier("")).toBeNull();
  });
});

describe("safeNextPath", () => {
  it("keeps same-site paths", () => {
    expect(safeNextPath("/settings/users")).toBe("/settings/users");
  });

  it("refuses other sites and loops", () => {
    expect(safeNextPath("https://evil.example")).toBe("/");
    expect(safeNextPath("//evil.example")).toBe("/");
    expect(safeNextPath("/\\evil.example")).toBe("/");
    expect(safeNextPath("/login")).toBe("/");
    expect(safeNextPath(null)).toBe("/");
  });
});
