import { describe, expect, it } from "vitest";
import { amountInWords } from "./amount-in-words";

describe("amountInWords", () => {
  it.each([
    ["0", "Rupees Zero Only"],
    ["1", "Rupees One Only"],
    ["19", "Rupees Nineteen Only"],
    ["20.05", "Rupees Twenty and Five Paise Only"],
    ["0.5", "Rupees Zero and Fifty Paise Only"],
    ["110", "Rupees One Hundred Ten Only"],
    ["1000", "Rupees One Thousand Only"],
    ["100000", "Rupees One Lakh Only"],
    ["149625.50", "Rupees One Lakh Forty Nine Thousand Six Hundred Twenty Five and Fifty Paise Only"],
    ["10000000", "Rupees One Crore Only"],
    ["123456789", "Rupees Twelve Crore Thirty Four Lakh Fifty Six Thousand Seven Hundred Eighty Nine Only"],
    ["999999999999.99", "Rupees Ninety Nine Thousand Nine Hundred Ninety Nine Crore Ninety Nine Lakh Ninety Nine Thousand Nine Hundred Ninety Nine and Ninety Nine Paise Only"],
  ])("%s", (amount, text) => expect(amountInWords(amount)).toBe(text));
});
