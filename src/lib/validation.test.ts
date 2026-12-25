import { describe, expect, it } from "vitest";
import { decodeError, err, optionalText, requiredText } from "./validation";

describe("text fields", () => {
  it("stores textarea line breaks as \\n", () => {
    expect(optionalText(3000).parse("  Line one\r\nLine two\r\n")).toBe("Line one\nLine two");
    expect(requiredText(50).parse("a\rb")).toBe("a\nb");
  });

  it("counts a line break once against the limit", () => {
    expect(optionalText(5).safeParse("ab\r\ncd").success).toBe(true);
    expect(optionalText(5).safeParse("ab\r\ncde").success).toBe(false);
  });

  it("turns an empty optional text into null and rejects an empty required one", () => {
    expect(optionalText().parse("   ")).toBeNull();
    const result = requiredText().safeParse("  ");
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe("required");
  });
});

describe("error keys", () => {
  it("round-trips parameters", () => {
    expect(decodeError(err("numberRange", { min: 0, max: 365 }))).toEqual({
      key: "numberRange",
      params: { min: 0, max: 365 },
    });
    expect(decodeError("required")).toEqual({ key: "required" });
  });
});
