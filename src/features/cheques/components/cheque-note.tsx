import { useTranslations } from "next-intl";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { inHand, validUntil } from "../steps";

type Cheque = {
  status: "RECEIVED" | "DEPOSITED" | "CLEARED" | "BOUNCED";
  chequeDate: Date;
  depositedOn: Date | null;
  clearedOn: Date | null;
  bouncedOn: Date | null;
  bounceReason: string | null;
};

/** One line about a cheque: from when it can go to the bank, how long it is valid, when it cleared, why it bounced. */
export function ChequeNote({ cheque, today, className }: { cheque: Cheque; today: Date; className?: string }) {
  const t = useTranslations("cheques");
  const { status, chequeDate, depositedOn, clearedOn, bouncedOn, bounceReason } = cheque;
  const until = formatDate(validUntil(chequeDate));
  const [text, tone] = ((): [string, "red" | "amber" | null] => {
    switch (status) {
      case "RECEIVED":
        switch (inHand(chequeDate, today)) {
          case "early":
            return [t("fromDay", { date: formatDate(chequeDate) }), null];
          case "ready":
            return [t("validUntil", { date: until }), null];
          case "soonTooOld":
            return [t("soonTooOld", { date: until }), "amber"];
          case "tooOld":
            return [t("tooOld", { date: until }), "red"];
        }
      case "DEPOSITED":
        return [t("atBankSince", { date: formatDate(depositedOn ?? chequeDate) }), null];
      case "CLEARED":
        return [t("clearedOn", { date: formatDate(clearedOn ?? chequeDate) }), null];
      case "BOUNCED":
        return [t("bouncedOn", { date: formatDate(bouncedOn ?? chequeDate), reason: bounceReason ?? "" }), "red"];
    }
  })();
  return (
    <span
      className={cn(
        "wrap-anywhere tabular-nums",
        tone === "red" ? "text-red-700" : tone === "amber" ? "text-amber-800" : "text-muted-foreground",
        tone && "font-medium",
        className,
      )}
    >
      {text}
    </span>
  );
}
