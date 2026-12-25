import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { AGES, type Age } from "../ageing";
import { moneyHref, type MoneyView } from "../list-url";
import type { MoneyTotals } from "../queries";

/** One colour from light to dark, because the ages are steps of one thing. Checked for contrast and colour blindness. */
const FILL: Record<Age, string> = { "30": "bg-[#93b4e8]", "60": "bg-[#5b8bdb]", "90": "bg-[#2f5fb8]", old: "bg-[#1b3b7a]" };

/** What is open, by the age of the bills. A part of the bar, or its name below, shows only those customers. */
export async function AgeBar({ totals, view }: { totals: MoneyTotals; view: MoneyView }) {
  const t = await getTranslations("money");
  const shown = AGES.filter((age) => !totals.ages[age].isZero());
  const share = (age: Age) => totals.ages[age].div(totals.total).times(100);
  const hrefOf = (age: Age) => moneyHref({ q: view.q, show: view.show, age: view.age === age ? null : age });
  const faded = (age: Age) => view.age !== null && view.age !== age;
  return (
    <div className="grid gap-1">
      <p className="text-sm text-muted-foreground">{t("byAge")}</p>
      {/* The names below are the same links, with their amounts: this bar is for the eye and the finger. */}
      <div className="flex h-11 items-center gap-0.5" aria-hidden>
        {shown.map((age) => (
          <Link
            key={age}
            href={hrefOf(age)}
            tabIndex={-1}
            title={t("ageShare", { age: t(`ages.${age}`), amount: formatMoney(totals.ages[age]), share: share(age).toFixed(0) })}
            style={{ flexGrow: share(age).toNumber() }}
            className="group flex h-11 min-w-1.5 basis-0 items-center"
          >
            <span className={cn("h-3 w-full rounded-[3px] transition-opacity group-hover:opacity-80", FILL[age], faded(age) && "opacity-35")} />
          </Link>
        ))}
      </div>
      <ul className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {AGES.map((age) => {
          const amount = totals.ages[age];
          const content = (
            <>
              <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <span className={cn("size-2.5 shrink-0 rounded-[3px]", FILL[age])} aria-hidden />
                {t(`ages.${age}`)}
              </span>
              <span className="font-medium tabular-nums">{formatMoney(amount)}</span>
            </>
          );
          const box = "grid min-h-11 content-center gap-0.5 rounded-lg border px-3 py-2";
          return (
            <li key={age}>
              {amount.isZero() ? (
                <div className={cn(box, "border-dashed text-muted-foreground")}>{content}</div>
              ) : (
                <Link
                  href={hrefOf(age)}
                  aria-current={view.age === age ? "true" : undefined}
                  className={cn(box, "transition-colors hover:bg-muted/60", view.age === age && "border-primary bg-secondary")}
                >
                  {content}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
