import { MessageSquareQuote } from "lucide-react";

/** What the customer asked for in the enquiry, above the form that answers it. */
export function WantedNote({ title, text }: { title: string; text: string }) {
  return (
    <div className="mb-5 flex items-start gap-2.5 rounded-xl bg-secondary px-4 py-3 text-sm text-secondary-foreground">
      <MessageSquareQuote className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="min-w-0 wrap-anywhere">
        <p className="font-medium">{title}</p>
        <p className="whitespace-pre-line">{text}</p>
      </div>
    </div>
  );
}
