"use client";

import { useEffect } from "react";
import { TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";

export default function AuthError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  const t = useTranslations("errorPage");

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="w-full max-w-sm">
      <EmptyState
        icon={TriangleAlert}
        title={t("title")}
        text={t("text")}
        action={<Button onClick={() => retry()}>{t("retry")}</Button>}
      />
    </div>
  );
}
