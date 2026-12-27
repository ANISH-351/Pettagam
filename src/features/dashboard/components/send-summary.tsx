"use client";

import { MessageCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { useNewTabForm } from "@/features/documents/components/send-parts";
import { formatPhone } from "@/lib/phone";

/** One tap: a new tab notes who sent the summary, then goes on to WhatsApp with the text (default 16). */
export function SendSummary({ day, phone }: { /** YYYY-MM-DD */ day: string; phone: string | null }) {
  const t = useTranslations("summary");
  const openOwn = useNewTabForm(() => undefined);
  const openOther = useNewTabForm(() => undefined);
  const form = { method: "post", action: "/api/summary/send", target: "_blank" } as const;
  const green = "w-full bg-emerald-700 text-white hover:bg-emerald-800 focus-visible:ring-emerald-600/40";
  return (
    <div className="grid gap-2">
      {phone && (
        <form {...form} onSubmit={openOwn} className="grid gap-1.5">
          <input type="hidden" name="day" value={day} />
          <Button type="submit" size="lg" className={green}>
            <MessageCircle aria-hidden />
            {t("sendOwn")}
          </Button>
          <p className="text-center text-sm text-muted-foreground tabular-nums">{t("sendOwnHint", { phone: formatPhone(phone).replaceAll(" ", "\u00a0") })}</p>
        </form>
      )}
      <form {...form} onSubmit={openOther}>
        <input type="hidden" name="day" value={day} />
        <input type="hidden" name="to" value="other" />
        <Button type="submit" size={phone ? undefined : "lg"} variant={phone ? "outline" : "default"} className={phone ? "w-full" : green}>
          {!phone && <MessageCircle aria-hidden />}
          {t(phone ? "sendOther" : "sendChoose")}
        </Button>
      </form>
    </div>
  );
}
