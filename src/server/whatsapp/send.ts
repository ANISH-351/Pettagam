import "server-only";
import { whatsappLink } from "@/lib/phone";
import { logActivity, type ActivityEntry } from "@/server/activity-log";
import type { ScopedTx } from "@/server/tenant";

/** wa.me carries the text in the address, and Tamil letters take 9 characters each there. */
export const MESSAGE_MAX = 1500;

/**
 * The one way a message leaves the app (PROJECT_SPEC §5). Today it is click-to-chat: the history gets
 * "who sent what to whom", and the caller opens the returned address, where the person taps send. The
 * official WhatsApp API can take its place here later without a change to the screens.
 */
export async function sendWhatsApp(
  tx: ScopedTx,
  message: { /** Null: WhatsApp asks for the chat, and we don't know which it was. */ to: string | null; text: string },
  about: Omit<ActivityEntry, "action" | "meta"> & { /** A payment reminder stands apart in the history. */ action?: "reminder" },
): Promise<string> {
  await logActivity(tx, {
    ...about,
    action: about.action ?? "whatsapp",
    changes: { ...(message.to ? { sentTo: [null, message.to] } : {}), ...about.changes },
    meta: { message: message.text },
  });
  return whatsappLink(message.to, message.text);
}
