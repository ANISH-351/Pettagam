import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { NoAccess } from "@/components/shared/no-access";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { ActivityList } from "@/features/activity/components/activity-list";
import { entityHistory } from "@/features/activity/queries";
import { DeleteItemButton, RestoreItemButton } from "@/features/items/components/delete-restore";
import { ItemForm } from "@/features/items/components/item-form";
import { returnHref } from "@/features/items/list-url";
import { getItem, isItemUsed, itemCategories, usedHsnCodes } from "@/features/items/queries";
import { formatDay } from "@/lib/dates";
import { gstRateText } from "@/lib/gst";
import { formatAmount } from "@/lib/money";
import { can } from "@/lib/permissions";
import { getAppContext } from "@/server/auth/current-user";

/** An item has no page of its own: its form, with its history below. */
export default async function EditItemPage({ params, searchParams }: PageProps<"/items/[id]/edit">) {
  const { user, db } = await getAppContext();
  if (!can(user.role, "items.manage")) return <NoAccess />;
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const t = await getTranslations("items");

  const [item, used, categories, hsnCodes, history] = await Promise.all([
    getItem(db, id),
    isItemUsed(db, id),
    itemCategories(db),
    usedHsnCodes(db),
    entityHistory(db, "item", id, 20),
  ]);
  if (!item) notFound();
  const isOwner = can(user.role, "items.delete");
  const returnTo = returnHref(query);

  return (
    <div className="mx-auto grid max-w-2xl grid-cols-1 gap-5">
      <PageHeader
        title={
          item.deletedAt ? (
            <span className="inline-flex flex-wrap items-center gap-2">
              {item.name}
              <StatusBadge tone="grey">{t("deletedBadge")}</StatusBadge>
            </span>
          ) : (
            t("editTitle", { name: item.name })
          )
        }
        back={{ href: returnTo, label: t("title") }}
        className="mb-0"
      />

      {item.deletedAt ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-100 p-4 text-sm text-slate-800 ring-1 ring-slate-500/20">
          <p>{t("deletedBanner", { date: formatDay(item.deletedAt) })}</p>
          {isOwner && <RestoreItemButton id={item.id} />}
        </div>
      ) : (
        <ItemForm
          id={item.id}
          unitLocked={used}
          categories={categories}
          hsnCodes={hsnCodes}
          returnTo={returnTo}
          saved={{
            name: item.name,
            unit: item.unit,
            gstRate: gstRateText(item.gstRate),
            defaultRate: item.defaultRate ? formatAmount(item.defaultRate) : "",
            hsnCode: item.hsnCode ?? "",
            category: item.category ?? "",
            description: item.description ?? "",
          }}
        />
      )}

      <section className="grid grid-cols-1 gap-3">
        <h2 className="font-semibold">{t("history")}</h2>
        {history.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("historyEmpty")}</p>
        ) : (
          <div className="rounded-xl bg-card ring-1 ring-foreground/10">
            <ActivityList rows={history} />
          </div>
        )}
      </section>

      {isOwner && !item.deletedAt && (
        <div className="flex justify-end border-t pt-4">
          <DeleteItemButton id={item.id} name={item.name} />
        </div>
      )}
    </div>
  );
}
