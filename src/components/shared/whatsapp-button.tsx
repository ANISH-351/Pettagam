import { MessageCircle } from "lucide-react";
import { whatsappLink } from "@/lib/phone";
import { cn } from "@/lib/utils";

/**
 * Opens WhatsApp with the message ready; the user taps send (click-to-chat, PROJECT_SPEC §5).
 * Without a number, WhatsApp asks which chat to send it to.
 */
export function WhatsAppButton({
  phone,
  text,
  label,
  className,
}: {
  phone: string | null;
  text: string;
  label: string;
  className?: string;
}) {
  return (
    <a
      href={whatsappLink(phone, text)}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 text-[0.9375rem] font-medium text-white transition-colors hover:bg-emerald-800 focus-visible:ring-3 focus-visible:ring-emerald-600/40 focus-visible:outline-none",
        className,
      )}
    >
      <MessageCircle className="size-5" aria-hidden />
      {label}
    </a>
  );
}
