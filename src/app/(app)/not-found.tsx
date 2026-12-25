import Link from "next/link";
import { SearchX } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/shared/empty-state";
import { buttonVariants } from "@/components/ui/button";

/** For records that don't exist (or belong to another company), shown inside the app shell. */
export default async function AppNotFound() {
  const t = await getTranslations("notFound");
  return (
    <EmptyState
      icon={SearchX}
      title={t("title")}
      text={t("text")}
      className="mt-6"
      action={
        <Link href="/" className={buttonVariants()}>
          {t("home")}
        </Link>
      }
    />
  );
}
