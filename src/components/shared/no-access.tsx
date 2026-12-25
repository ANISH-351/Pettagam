import Link from "next/link";
import { ShieldOff } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "./empty-state";

/** Shown instead of a screen the user's role doesn't include. The server has already refused the data. */
export async function NoAccess() {
  const t = await getTranslations("noAccess");
  return (
    <EmptyState
      icon={ShieldOff}
      title={t("title")}
      text={t("text")}
      action={
        <Link href="/" className={buttonVariants()}>
          {t("home")}
        </Link>
      }
      className="mt-6"
    />
  );
}
