import { getAppContext } from "@/server/auth/current-user";
import type { EntityType } from "@/server/activity-log";
import { entityHistory } from "../queries";
import { ActivityList } from "./activity-list";

/** "Recent changes" panel at the bottom of a record's page (spec §3.3: every record shows its history). */
export async function History({
  entityType,
  entityId,
  title,
}: {
  entityType: EntityType;
  entityId: string;
  title: string;
}) {
  const { db } = await getAppContext();
  const rows = await entityHistory(db, entityType, entityId);
  if (rows.length === 0) return null;

  return (
    <section className="rounded-xl bg-card ring-1 ring-foreground/10">
      <h2 className="border-b px-4 py-3 font-semibold sm:px-5">{title}</h2>
      <ActivityList rows={rows} />
    </section>
  );
}
