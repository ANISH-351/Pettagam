import Link from "next/link";
import { useTranslations } from "next-intl";
import { formatMoney, type Dec } from "@/lib/money";
import { chequesHref } from "../list-url";

const LINK = "-my-2.5 inline-block py-2.5 font-medium text-primary underline-offset-4 hover:underline";

/** "Cheques not cleared: ₹1,45,000 · ₹95,000 in hand · ₹50,000 at the bank" (default 21). */
export function ChequesLine({ inHand, atBank }: { inHand: Dec; atBank: Dec }) {
  const t = useTranslations("money");
  const all = inHand.plus(atBank);
  if (all.isZero()) return null;
  return (
    <p className="flex flex-wrap items-baseline gap-x-4 gap-y-2 text-sm tabular-nums">
      <span>{t("cheques", { amount: formatMoney(all) })}</span>
      {!inHand.isZero() && (
        <Link href={chequesHref({ show: "hand" })} className={LINK}>
          {t("chequesInHand", { amount: formatMoney(inHand) })}
        </Link>
      )}
      {!atBank.isZero() && (
        <Link href={chequesHref({ show: "bank" })} className={LINK}>
          {t("chequesAtBank", { amount: formatMoney(atBank) })}
        </Link>
      )}
    </p>
  );
}
