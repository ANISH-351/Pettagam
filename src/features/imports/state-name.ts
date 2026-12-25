import { isStateCode } from "@/lib/states";
import en from "../../../messages/en.json";
import ta from "../../../messages/ta.json";

/** Letters only, so "Tamil Nadu", "TAMILNADU" and "Tamil-Nadu" are the same; "&" counts as "and". */
const key = (text: string) =>
  text
    .normalize("NFKC")
    .toLowerCase()
    .replaceAll("&", "and")
    .replace(/[^\p{L}\p{M}]/gu, "");

/** Short forms and older or common spellings that lists really contain. */
const ALIASES: Record<string, string> = {
  jk: "01", jammuandkashmir: "01", jammukashmir: "01", hp: "02", pb: "03", ch: "04", uk: "05", ua: "05",
  uttaranchal: "05", uttrakhand: "05", hr: "06", dl: "07", newdelhi: "07", nctofdelhi: "07", rj: "08", up: "09",
  br: "10", sk: "11", ar: "12", nl: "13", mn: "14", mz: "15", tr: "16", ml: "17", as: "18", wb: "19", jh: "20",
  or: "21", od: "21", orissa: "21", cg: "22", ct: "22", chattisgarh: "22", chhatisgarh: "22", mp: "23", gj: "24",
  dadraandnagarhaveli: "26", dnh: "26", damananddiu: "26", dd: "26", mh: "27", ka: "29", kar: "29", ga: "30",
  ld: "31", kl: "32", keralam: "32", tn: "33", tamilnad: "33", thamizhnadu: "33", tamizhnadu: "33", py: "34", pondicherry: "34",
  pondy: "34", an: "35", andamanandnicobar: "35", ts: "36", tg: "36", telengana: "36", ap: "37", la: "38",
};

const BY_NAME = new Map<string, string>(Object.entries(ALIASES));
for (const states of [en.states, ta.states]) {
  for (const [code, name] of Object.entries(states)) {
    if (code !== "25" && code !== "28") BY_NAME.set(key(name), code); // old codes only come from a GSTIN
  }
}

/** "Tamil Nadu", "TN", "33", "33-Tamil Nadu" or "தமிழ்நாடு" → "33"; null when it isn't a state. */
export function stateCodeFromText(text: string): string | null {
  const byName = BY_NAME.get(key(text));
  if (byName) return byName;
  const digits = /^\D*(\d{1,2})\D*$/.exec(text.trim())?.[1];
  const code = digits?.padStart(2, "0");
  // A number with an unknown name beside it ("33 Colombo") is not trusted.
  return isStateCode(code) && key(text) === "" ? code : null;
}
