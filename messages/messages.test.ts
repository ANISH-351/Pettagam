import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";
import en from "./en.json";
import ta from "./ta.json";

type Tree = { [key: string]: string | Tree };

function flatten(tree: Tree, prefix = ""): Map<string, string> {
  const out = new Map<string, string>();
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") out.set(path, value);
    else for (const [k, v] of flatten(value, path)) out.set(k, v);
  }
  return out;
}

/** Top-level ICU argument names: "{who} added {entity}" → ["entity", "who"]. */
function argumentsOf(message: string): string[] {
  const names = new Set<string>();
  let depth = 0;
  for (let i = 0; i < message.length; i++) {
    if (message[i] === "{") {
      if (depth === 0) {
        const match = /^\{\s*([A-Za-z0-9_]+)/.exec(message.slice(i));
        if (match) names.add(match[1]);
      }
      depth++;
    } else if (message[i] === "}") {
      depth--;
    }
  }
  return [...names].sort();
}

const english = flatten(en);
const tamil = flatten(ta);

describe("translation files", () => {
  it("have the same keys in English and Tamil", () => {
    expect([...tamil.keys()].filter((k) => !english.has(k))).toEqual([]);
    expect([...english.keys()].filter((k) => !tamil.has(k))).toEqual([]);
  });

  it("use the same placeholders in both languages", () => {
    const mismatched = [...english.entries()]
      .filter(([key, text]) => argumentsOf(text).join() !== argumentsOf(tamil.get(key) ?? "").join())
      .map(([key]) => key);
    expect(mismatched).toEqual([]);
  });

  it("have no empty texts", () => {
    const empty = [...english, ...tamil].filter(([, text]) => text.trim() === "").map(([k]) => k);
    expect(empty).toEqual([]);
  });

  it("can all be read as texts with placeholders", () => {
    // Message templates keep their own { } words and are never read this way (features/messages).
    const broken = [["en", english] as const, ["ta", tamil] as const].flatMap(([locale, texts]) =>
      [...texts].flatMap(([key, text]) => {
        if (key.startsWith("messageTemplates.")) return [];
        const problems: string[] = [];
        const t = createTranslator({ locale, messages: { text }, onError: (error) => problems.push(error.code) });
        t("text" as never);
        return problems.includes("INVALID_MESSAGE") ? [`${locale}: ${key}`] : [];
      }),
    );
    expect(broken).toEqual([]);
  });
});
