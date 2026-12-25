import type { Unit } from "@/generated/prisma/enums";

// The units things are sold in (GST unit codes). Labels are in messages: `units.<code>`.

export const UNITS = ["PCS", "KGS", "MTR", "DOZ", "BAG", "ROL"] as const satisfies readonly Unit[];

export const isUnit = (text: unknown): text is Unit => (UNITS as readonly unknown[]).includes(text);

/** Pieces, bags and rolls are counted; kilos, metres and dozens can be measured in parts. */
export const isWholeUnit = (unit: Unit): boolean => unit === "PCS" || unit === "BAG" || unit === "ROL";

/** Other ways people and Tally write each unit. Not "MTS" or "MT" for metres: in GST that is a tonne. */
const SPELLINGS: Record<Unit, readonly string[]> = {
  PCS: ["pcs", "pc", "pce", "piece", "pieces", "nos", "no", "number", "numbers", "each", "ea", "பீஸ்", "எண்ணம்"],
  KGS: ["kgs", "kg", "kgm", "kilo", "kilos", "kilogram", "kilograms", "kilogrammes", "கிலோ", "கிலோகிராம்"],
  MTR: ["mtr", "mtrs", "m", "meter", "meters", "metre", "metres", "மீட்டர்"],
  DOZ: ["doz", "dozs", "dz", "dzn", "dozen", "dozens", "டஜன்"],
  BAG: ["bag", "bags", "மூட்டை", "பை"],
  ROL: ["rol", "rolls", "roll", "ரோல்"],
};

const BY_SPELLING = new Map(UNITS.flatMap((unit) => SPELLINGS[unit].map((text) => [text.normalize("NFC"), unit] as const)));

/** "Nos", "KGS-KILOGRAMS", "Mtrs." → the unit; null when it isn't one of ours. */
export function unitFromText(text: string): Unit | null {
  const cleaned = text.normalize("NFC").toLowerCase().replace(/[.\s]/g, "");
  // GST portals write "PCS-PIECES": both sides must mean the same unit.
  const parts = cleaned.split("-").filter(Boolean);
  if (parts.length === 0 || parts.length > 2) return null;
  const units = parts.map((part) => BY_SPELLING.get(part) ?? null);
  return units.every((unit) => unit === units[0]) ? units[0] : null;
}
