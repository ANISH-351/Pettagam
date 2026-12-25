import { FileDown, MessageCircle, Phone } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { HtmlLang } from "@/components/layout/html-lang";
import { buttonVariants } from "@/components/ui/button";
import { DocumentView } from "@/features/documents/components/document-view";
import type { DocumentData, Seller } from "@/features/documents/document";
import type { AppLocale } from "@/i18n/config";
import { formatPhone, telHref, whatsappLink } from "@/lib/phone";
import { CountVisit } from "./count-visit";

/**
 * The page of a buyer's link: who it is from, what it is, Download, Call and WhatsApp, and the document.
 * Without a `doc`, `children` is all there is to see.
 */
export async function PublicShell({
  token,
  locale,
  seller,
  doc,
  title,
  whatsappText,
  subtitle,
  children,
  after,
}: {
  token: string;
  locale: AppLocale;
  /** Our details as they are now: this is where the buyer calls. */
  seller: Seller;
  doc?: DocumentData;
  title: string;
  whatsappText: string;
  subtitle?: React.ReactNode;
  /** Notices above the buttons. */
  children?: React.ReactNode;
  /** Between the buttons and the document. */
  after?: React.ReactNode;
}) {
  const t = await getTranslations({ locale, namespace: "publicPage" });
  const place = [seller.city, seller.pincode].filter(Boolean).join(" ");
  return (
    <main lang={locale} className="mx-auto grid w-full max-w-4xl grid-cols-1 gap-4 p-4 pb-10 sm:gap-5 sm:p-6">
      <header className="flex items-center gap-3">
        {(doc ? doc.seller.hasLogo : seller.logo !== null) && (
          // eslint-disable-next-line @next/next/no-img-element -- served by our own route, already small
          <img
            src={`/p/${token}/logo?v=${seller.logo?.updatedAt.getTime()}`}
            alt=""
            className="size-14 shrink-0 rounded-lg bg-card object-contain p-1 ring-1 ring-foreground/10"
          />
        )}
        <div className="min-w-0 wrap-anywhere">
          <p className="text-lg leading-tight font-semibold">{seller.name}</p>
          <p className="text-sm text-muted-foreground">
            {[place, seller.phone && formatPhone(seller.phone)].filter(Boolean).join(" · ")}
          </p>
        </div>
      </header>

      <div className="grid gap-1">
        <h1 className="text-2xl font-semibold tracking-tight wrap-anywhere">{title}</h1>
        {subtitle}
      </div>

      {children}

      <div className="flex flex-wrap gap-2 *:grow sm:*:grow-0">
        <a href={`/p/${token}/pdf`} className={buttonVariants({ size: "lg", className: "basis-full sm:basis-auto" })}>
          <FileDown aria-hidden />
          {t("download")}
        </a>
        {seller.phone && (
          <>
            <a href={telHref(seller.phone)} className={buttonVariants({ variant: "outline", size: "lg" })}>
              <Phone aria-hidden />
              {t("call")}
            </a>
            <a
              href={whatsappLink(seller.phone, whatsappText)}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: "outline", size: "lg" })}
            >
              <MessageCircle className="text-emerald-700" aria-hidden />
              {t("whatsapp")}
            </a>
          </>
        )}
      </div>

      {after}

      {doc && <DocumentView doc={doc} locale={locale} />}
      <HtmlLang lang={locale} />
      <CountVisit token={token} />
    </main>
  );
}
