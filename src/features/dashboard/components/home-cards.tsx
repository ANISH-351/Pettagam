import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { chequesHref } from "@/features/cheques/list-url";
import { enquiriesHref } from "@/features/enquiries/list-url";
import { followUpsHref } from "@/features/follow-ups/list-url";
import { moneyHref } from "@/features/money/list-url";
import { ordersHref } from "@/features/orders/list-url";
import { paymentsHref } from "@/features/payments/list-url";
import { quotesHref } from "@/features/quotations/list-url";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { CountCard, MoneyCard } from "../cards";
import type { HomeData } from "../queries";

type Card = {
  key: string;
  href: string;
  value: string;
  label: string;
  /** A second line; `alarm` makes it red. */
  note?: { text: string; alarm?: boolean };
  alarm?: boolean;
};

/** The big numbers of Home. Each opens the list it counts. */
export async function HomeCards({ data }: { data: HomeData }) {
  const t = await getTranslations();
  const { home, glance, waiting, received, orders, followUps, quotes, enquiries, cheques, toBank } = data;

  const money = (key: MoneyCard): Card | null => {
    switch (key) {
      case "receive": {
        if (!glance) return null;
        const held = waiting && waiting.inHand.plus(waiting.atBank);
        return {
          key,
          href: moneyHref(),
          value: formatMoney(glance.totals.total),
          label: t("money.title"),
          note: held && !held.isZero() ? { text: t("money.cheques", { amount: formatMoney(held) }) } : undefined,
        };
      }
      case "overdue":
        return (
          glance && {
            key,
            href: moneyHref({ show: "overdue" }),
            value: formatMoney(glance.totals.overdue),
            label: t("home.cards.overdue"),
            note: glance.totals.late > 0 ? { text: t("money.customers", { count: glance.totals.late }) } : undefined,
            alarm: glance.totals.late > 0,
          }
        );
      case "received":
        return received && { key, href: paymentsHref({ show: "month" }), value: formatMoney(received.at(-1)!.amount), label: t("home.cards.received") };
    }
  };

  const count = (key: CountCard): Card | null => {
    const card = (value: number, href: string, note?: Card["note"], alarm = false): Card => ({
      key,
      href,
      value: String(value),
      label: t(`home.cards.${key}`),
      note,
      alarm,
    });
    switch (key) {
      case "orders": {
        // Where "Late" has a card of its own, it isn't said twice.
        const late = home.counts.includes("lateOrders") ? 0 : (orders?.late ?? 0);
        return orders && card(orders.open, ordersHref(), late > 0 ? { text: t("home.notes.late", { count: late }), alarm: true } : undefined);
      }
      case "lateOrders":
        return orders && card(orders.late, ordersHref({ show: "late" }), undefined, orders.late > 0);
      case "weekOrders":
        return orders && card(orders.week, ordersHref({ show: "week" }));
      case "followUps":
        return (
          followUps &&
          card(followUps.today, followUpsHref(), followUps.overdue > 0 ? { text: t("home.notes.overdue", { count: followUps.overdue }), alarm: true } : undefined)
        );
      case "quotes":
        return (
          quotes &&
          card(quotes.sent, quotesHref({ show: "sent" }), quotes.expired > 0 ? { text: t("home.notes.expired", { count: quotes.expired }) } : undefined)
        );
      case "enquiries":
        return enquiries === null ? null : card(enquiries, enquiriesHref({ show: "new" }));
      case "cheques":
        return cheques && card(cheques.count, chequesHref(), toBank ? { text: t("home.notes.toBank", { count: toBank }) } : undefined);
    }
  };

  const present = (cards: (Card | null)[]) => cards.filter((card) => card !== null);
  const [amounts, counts] = [present(home.money.map(money)), present(home.counts.map(count))];
  return (
    <div className="grid gap-3">
      {amounts.length > 0 && (
        // A long amount takes a line of its own rather than running out of its card.
        <ul className="flex flex-wrap gap-3">
          {amounts.map((card, index) => (
            <li key={card.key} className={cn("flex min-w-fit flex-1 basis-32 sm:basis-48", index === 0 && "max-sm:basis-full")}>
              <NumberCard card={card} size={index === 0 ? "text-2xl" : "text-lg sm:text-2xl"} />
            </li>
          ))}
        </ul>
      )}
      <ul className="flex gap-3">
        {counts.map((card) => (
          <li key={card.key} className="flex min-w-0 flex-1">
            <NumberCard card={card} size="text-2xl" />
          </li>
        ))}
      </ul>
    </div>
  );
}

function NumberCard({ card: { href, value, label, note, alarm }, size }: { card: Card; size: string }) {
  return (
    <Link
      href={href}
      className="grid w-full content-start gap-0.5 rounded-xl bg-card p-3 ring-1 ring-foreground/10 transition-colors hover:bg-muted/50 sm:p-4"
    >
      <span className={cn("font-semibold whitespace-nowrap tabular-nums", size, alarm && "text-red-700")}>{value}</span>
      {/* The words don't widen the card: only the number does. */}
      <span className="w-0 min-w-full text-sm wrap-anywhere text-muted-foreground">{label}</span>
      {note && (
        <span className={cn("w-0 min-w-full text-sm wrap-anywhere tabular-nums", note.alarm ? "font-medium text-red-700" : "text-muted-foreground")}>
          {note.text}
        </span>
      )}
    </Link>
  );
}
