"use client";

import { useRef } from "react";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";

/**
 * A panel that slides up over the screen, for a short form. It closes with ✕, Esc or Back, but not
 * by touching beside it: half-typed text would be lost. Put a <PanelBody> and a <PanelFooter> in
 * the form; the body scrolls and the footer stays in view.
 */
export function BottomPanel({
  open,
  onClose,
  title,
  description,
  startTyping = false,
  returnFocus,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  description?: React.ReactNode;
  /** Puts the cursor in the first field, which opens the keyboard on phones. */
  startTyping?: boolean;
  /** Where the cursor goes when the panel closes; without it, back to the button that opened it. */
  returnFocus?: () => HTMLElement | null;
  children: React.ReactNode;
}) {
  const tc = useTranslations("common");
  const panel = useRef<HTMLDivElement>(null);
  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()} disablePointerDismissal>
      <SheetContent
        ref={panel}
        initialFocus={() =>
          (startTyping ? panel.current?.querySelector<HTMLElement>("input:not([type=hidden]), textarea") : null) ??
          panel.current
        }
        finalFocus={returnFocus && (() => returnFocus() ?? true)}
        side="bottom"
        showCloseButton={false}
        className="max-h-[92dvh] gap-0 rounded-t-2xl text-base sm:mx-auto sm:max-w-lg"
      >
        <header className="flex items-start justify-between gap-3 border-b py-2 pr-2 pl-4 sm:pl-5">
          <div className="min-w-0 py-2">
            <SheetTitle className="text-lg leading-7 font-semibold">{title}</SheetTitle>
            {description && <SheetDescription>{description}</SheetDescription>}
          </div>
          <SheetClose render={<Button variant="ghost" size="icon" aria-label={tc("close")} />}>
            <X className="size-5" aria-hidden />
          </SheetClose>
        </header>
        {children}
      </SheetContent>
    </Sheet>
  );
}

/** For the <form> inside a panel: lets PanelBody scroll while PanelFooter stays. */
export const PANEL_FORM = "flex min-h-0 flex-1 flex-col";

export function PanelBody({ children }: { children: React.ReactNode }) {
  return <div className="grid min-h-0 flex-1 grid-cols-1 content-start gap-4 overflow-y-auto p-4 sm:p-5">{children}</div>;
}

export function PanelFooter({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid gap-2 border-t p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:px-5">{children}</div>
  );
}
