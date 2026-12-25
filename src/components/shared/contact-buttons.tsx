import { MessageCircle, Phone } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { telHref, whatsappLink } from "@/lib/phone";
import { cn } from "@/lib/utils";

type Contact = { phone: string | null; whatsappPhone: string | null };

/** WhatsApp goes to the WhatsApp number when there is one, else to the mobile number. */
const chatNumber = (contact: Contact) => contact.whatsappPhone ?? contact.phone;

/**
 * Big Call and WhatsApp buttons for the page of a customer or an enquiry. Nothing shows without a
 * number. Without `whatsappLabel` there is only Call, where another button already opens WhatsApp.
 */
export function ContactButtons({
  contact,
  callLabel,
  whatsappLabel,
}: {
  contact: Contact;
  callLabel: string;
  whatsappLabel?: string;
}) {
  const chat = whatsappLabel ? chatNumber(contact) : null;
  return (
    <>
      {contact.phone && (
        <a href={telHref(contact.phone)} className={buttonVariants({ variant: "outline" })}>
          <Phone aria-hidden />
          {callLabel}
        </a>
      )}
      {chat && (
        <a
          href={whatsappLink(chat, "")}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            buttonVariants(),
            "bg-emerald-700 text-white hover:bg-emerald-800 focus-visible:ring-emerald-600/40",
          )}
        >
          <MessageCircle aria-hidden />
          {whatsappLabel}
        </a>
      )}
    </>
  );
}

/** Small Call and WhatsApp icons beside a customer or an enquiry in a list. */
export function ContactIcons({
  contact,
  callLabel,
  whatsappLabel,
}: {
  contact: Contact;
  callLabel: string;
  whatsappLabel: string;
}) {
  const chat = chatNumber(contact);
  const icon = "inline-flex size-11 items-center justify-center rounded-full transition-colors";
  return (
    <>
      {contact.phone && (
        <a href={telHref(contact.phone)} aria-label={callLabel} title={callLabel} className={cn(icon, "text-primary hover:bg-secondary")}>
          <Phone className="size-5" aria-hidden />
        </a>
      )}
      {chat && (
        <a
          href={whatsappLink(chat, "")}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={whatsappLabel}
          title={whatsappLabel}
          className={cn(icon, "text-emerald-700 hover:bg-emerald-50")}
        >
          <MessageCircle className="size-5" aria-hidden />
        </a>
      )}
    </>
  );
}
