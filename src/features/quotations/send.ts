import "server-only";
import { getTranslations } from "next-intl/server";
import type { Language } from "@/generated/prisma/enums";
import { docCompany } from "@/features/documents/queries";
import { rememberRates } from "@/features/documents/save";
import { docTax } from "@/features/documents/tax";
import { planAfterSending } from "@/features/follow-ups/with-quotation";
import { todayIST } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import type { Changes } from "@/server/activity-log";
import { logActivity } from "@/server/activity-log";
import type { AppContext } from "@/server/auth/current-user";
import { openLink } from "@/server/public-links";
import { MESSAGE_MAX, sendWhatsApp } from "@/server/whatsapp/send";
import { quoteLabel } from "./label";
import { currentVersion, getQuotation } from "./queries";
import { taxIsCurrent } from "./tax-check";
import { movedToToday, redating } from "./versions";
import { enquirySent } from "./with-enquiry";

/** Why a quotation wasn't sent; the texts are in messages `quotations.problems`. */
export const SEND_PROBLEMS = [
  "notFound",
  "noPermission",
  "customerDeleted",
  "changedMeanwhile",
  "checkTotals",
  "noMobile",
  "noMessage",
] as const;
export type SendProblem = (typeof SEND_PROBLEMS)[number];

export type SendInput = {
  id: string;
  /** The version on the person's screen: if there is another one by now, nothing is sent. */
  revision: number;
  language: Language;
  /** Date an old draft today (default 15). */
  redate: boolean;
  /** null = "Mark as sent": printed, mailed, or handed over. */
  message: string | null;
};

export type SendResult =
  | { problem: SendProblem }
  | { number: string; first: boolean; planned: number; whatsappUrl: string | null };

/**
 * Sends the current version, or sends it once more. The first time it becomes Sent: its rates count as
 * the last ones given to this customer, the enquiry gets its price, and the follow-ups are planned.
 */
export async function sendQuotation({ db, user }: AppContext, input: SendInput): Promise<SendResult> {
  const [quotation, company, t] = await Promise.all([
    getQuotation(db, input.id),
    docCompany(db, user.companyId),
    getTranslations("followUps"),
  ]);
  if (!quotation) return { problem: "notFound" };
  const { customer } = quotation;
  if (customer.deletedAt) return { problem: "customerDeleted" };
  if (input.revision !== quotation.currentRevision) return { problem: "changedMeanwhile" };
  const to = customer.whatsappPhone ?? customer.phone;
  const text = input.message?.trim().slice(0, MESSAGE_MAX) ?? null;
  if (text !== null && !to) return { problem: "noMobile" };
  if (text === "") return { problem: "noMessage" };

  const version = currentVersion(quotation);
  const first = quotation.status === "DRAFT";
  const today = todayIST();
  const tax = docTax(customer, company);
  if (first && !taxIsCurrent(version, tax)) return { problem: "checkTotals" };

  const moveDates = first && (redating(version, today) === "must" || (redating(version, today) === "offer" && input.redate));
  const dates = moveDates
    ? movedToToday(version, today, company.quoteValidityDays)
    : { quoteDate: version.quoteDate, validUntil: version.validUntil };

  const who = { companyId: user.companyId, userId: user.id };
  return db.$transaction(async (tx): Promise<SendResult> => {
    let planned = 0;
    if (first) {
      // The draft as it was read above, still unsent and unchanged? Otherwise someone else was faster.
      const { count } = await tx.quotation.updateMany({
        where: { id: quotation.id, status: "DRAFT", currentRevision: input.revision, updatedAt: quotation.updatedAt },
        data: { status: "SENT", sentAt: new Date(), ...dates },
      });
      if (count === 0) return { problem: "changedMeanwhile" };
      await tx.quotationVersion.update({
        where: { id: version.id },
        data: {
          sentAt: new Date(),
          language: input.language,
          taxType: tax.taxType,
          placeOfSupply: tax.placeOfSupply,
          ...dates,
        },
      });

      await rememberRates(tx, {
        companyId: user.companyId,
        customerId: customer.id,
        type: "quotation",
        number: quotation.number,
        date: dates.quoteDate,
        lines: version.items,
      });

      await enquirySent(tx, { ...who, quotationId: quotation.id, enquiryId: quotation.enquiryId });
      planned = await planAfterSending(
        tx,
        { ...who, quotation, customer },
        {
          days: company.followUpDays,
          sentOn: today,
          note: t("autoNote", { number: quotation.number, amount: formatMoney(version.grandTotal) }),
          replacedNote: t("replacedNote", { number: quotation.number, version: version.revision }),
        },
      );
    }

    await openLink(tx, { kind: "quotation", id: quotation.id }, { ...who, quotationVersionId: version.id, language: input.language });

    const changes: Changes = first
      ? { status: ["DRAFT", "SENT"], ...(version.revision > 1 ? { version: [null, version.revision] } : {}) }
      : {};
    const about = {
      ...who,
      entityType: "quotation" as const,
      entityId: quotation.id,
      entityLabel: quoteLabel(quotation),
    };
    let whatsappUrl: string | null = null;
    if (text !== null && to) whatsappUrl = await sendWhatsApp(tx, { to, text }, { ...about, changes });
    else if (first) await logActivity(tx, { ...about, action: "status", changes });
    return { number: quotation.number, first, planned, whatsappUrl };
  });
}
