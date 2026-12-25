import { describe, expect, it } from "vitest";
import { withWord } from "./quick-words";

const words = ["No answer", "Will call back"];

describe("ready words", () => {
  it("fill an empty box and replace each other", () => {
    expect(withWord("  ", "No answer", words)).toBe("No answer");
    expect(withWord("No answer", "Will call back", words)).toBe("Will call back");
  });

  it("never remove what was typed", () => {
    expect(withWord("Asked for 3 colours.", "Will call back", words)).toBe("Asked for 3 colours, Will call back");
    expect(withWord("Will call back on Monday", "Will call back", words)).toBe("Will call back on Monday");
  });
});
