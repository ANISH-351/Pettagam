"use client";

import { TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

/** What the app asks about before it saves: entered already? much cash? The button saves all the same. */
export function DoubtsBox({
  doubts,
  saving,
  button,
}: {
  doubts: { key: string; text: string }[];
  saving: boolean;
  /** What the button sends along. */
  button: { name: string; value: string };
}) {
  const t = useTranslations("payments.doubts");
  if (doubts.length === 0) return null;
  return (
    <div role="alert" className="grid gap-3 rounded-xl bg-amber-50 p-4 text-amber-950 ring-1 ring-amber-600/30">
      <p className="flex items-center gap-2 font-medium">
        <TriangleAlert className="size-5 shrink-0 text-amber-700" aria-hidden />
        {t("title")}
      </p>
      <ul className="grid gap-2 text-sm wrap-anywhere">
        {doubts.map(({ key, text }) => (
          <li key={key}>{text}</li>
        ))}
      </ul>
      <Button type="submit" {...button} variant="outline" className="justify-self-start bg-white" disabled={saving}>
        {t("saveAnyway")}
      </Button>
    </div>
  );
}
