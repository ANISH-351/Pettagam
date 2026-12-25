import { getTranslations } from "next-intl/server";
import { NoAccess } from "@/components/shared/no-access";
import { PageHeader } from "@/components/shared/page-header";
import { ItemForm } from "@/features/items/components/item-form";
import { itemCategories, usedHsnCodes } from "@/features/items/queries";
import { can } from "@/lib/permissions";
import { getAppContext } from "@/server/auth/current-user";

export default async function NewItemPage() {
  const { user, db } = await getAppContext();
  if (!can(user.role, "items.manage")) return <NoAccess />;
  const t = await getTranslations("items");
  const [categories, hsnCodes] = await Promise.all([itemCategories(db), usedHsnCodes(db)]);

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title={t("newTitle")} back={{ href: "/items", label: t("title") }} />
      <ItemForm categories={categories} hsnCodes={hsnCodes} />
    </div>
  );
}
