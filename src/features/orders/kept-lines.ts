import { toDec, type MoneyValue } from "@/lib/money";
import { savedKey } from "./hidden-rates";

// A line of an order keeps its identity when the order is saved again, because invoices point to it. What
// is billed of it is fixed (plans/08-invoices.md, defaults 12 and 13).

type Typed = { key: string; itemId: string };
type Saved = { id: string; itemId: string; invoicedQty: MoneyValue };

const isBilled = (line: Saved) => !toDec(line.invoicedQty).isZero();

/**
 * The saved line each typed one continues, or null for a new one. A billed item that was taken out and
 * added again is its old line.
 */
export function savedLines<S extends Saved>(typed: readonly Typed[], saved: readonly S[]): (S | null)[] {
  const free = new Map(saved.map((line, index) => [savedKey(index), line]));
  const take = (key: string, line: S) => {
    free.delete(key);
    return line;
  };
  const found = typed.map(({ key, itemId }) => {
    const line = free.get(key);
    return line?.itemId === itemId ? take(key, line) : null;
  });
  return found.map((line, index) => {
    if (line) return line;
    const [key, again] = [...free].find(([, one]) => one.itemId === typed[index].itemId && isBilled(one)) ?? [];
    return key && again ? take(key, again) : null;
  });
}

/** Billed lines that are missing, and those with less than what is billed (by their place in `kept`). */
export function billedProblems<S extends Saved>(kept: readonly (S | null)[], qty: readonly MoneyValue[], saved: readonly S[]) {
  return {
    missing: saved.filter((line) => isBilled(line) && !kept.includes(line)),
    tooLow: kept.flatMap((line, index) => (line && toDec(qty[index]).lessThan(toDec(line.invoicedQty)) ? [{ line, index }] : [])),
  };
}
