import "server-only";
import { fillTemplate } from "@/features/messages/placeholders";
import { messageTexts } from "@/features/messages/queries";
import { formatDate, toISODate, todayIST } from "@/lib/dates";
import type { AppContext } from "@/server/auth/current-user";
import { MESSAGE_MAX, sendWhatsApp } from "@/server/whatsapp/send";
import { daySummary } from "./queries";
import { dayOf, summaryValues, whichDay } from "./summary";

/**
 * The summary of a day as a message to the owner, or to a chat they choose in WhatsApp (`own` = false). The
 * numbers are those of this moment. Null when that day is neither today nor yesterday any more.
 */
export async function sendSummary({ db, user }: Pick<AppContext, "db" | "user">, input: { day: string; own: boolean }): Promise<string | null> {
  const today = todayIST();
  const which = whichDay(input.day, today);
  if (!which) return null;
  const day = dayOf(which, today);
  const [summary, texts] = await Promise.all([daySummary({ db, user }, day, today), messageTexts(db, "DAILY_SUMMARY")]);
  const text = fillTemplate("DAILY_SUMMARY", texts[user.language].text, summaryValues(summary, day, user.companyName)).slice(0, MESSAGE_MAX);
  return db.$transaction((tx) =>
    sendWhatsApp(
      tx,
      { to: input.own ? user.phone : null, text },
      { companyId: user.companyId, userId: user.id, entityType: "summary", entityId: toISODate(day), entityLabel: formatDate(day) },
    ),
  );
}
