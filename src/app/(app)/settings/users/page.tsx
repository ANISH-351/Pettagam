import Link from "next/link";
import { UserPlus, Users } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { DataTable } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { NoAccess } from "@/components/shared/no-access";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { formatDay } from "@/lib/dates";
import { can } from "@/lib/permissions";
import { formatPhone } from "@/lib/phone";
import { getAppContext } from "@/server/auth/current-user";

export default async function UsersPage() {
  const { user, db } = await getAppContext();
  if (!can(user.role, "users.manage")) return <NoAccess />;
  const t = await getTranslations();

  const users = await db.user.findMany({
    select: { id: true, name: true, role: true, phone: true, email: true, isActive: true, lastLoginAt: true },
    orderBy: [{ isActive: "desc" }, { name: "asc" }],
  });
  type Row = (typeof users)[number];

  const login = (row: Row) => (row.phone ? formatPhone(row.phone) : (row.email ?? ""));
  const status = (row: Row) =>
    row.isActive ? (
      <StatusBadge tone="green">{t("users.active")}</StatusBadge>
    ) : (
      <StatusBadge tone="grey">{t("users.inactive")}</StatusBadge>
    );
  // The list shows the date only; the person's own page shows the time too.
  const lastLogin = (row: Row) =>
    row.lastLoginAt ? t("users.lastLogin", { when: formatDay(row.lastLoginAt) }) : t("users.neverLoggedIn");
  const name = (row: Row) => (
    <>
      {row.name}
      {row.id === user.id && <span className="ml-1.5 text-sm font-normal text-muted-foreground">({t("users.you")})</span>}
    </>
  );

  const addButton = (
    <Link href="/settings/users/new" className={buttonVariants()}>
      <UserPlus aria-hidden />
      {t("users.add")}
    </Link>
  );

  return (
    <>
      <PageHeader
        title={t("users.title")}
        description={t("users.description", { company: user.companyName })}
        back={{ href: "/settings", label: t("settings.title") }}
        actions={addButton}
      />
      <DataTable
        rows={users}
        rowKey={(row) => row.id}
        rowHref={(row) => `/settings/users/${row.id}`}
        caption={t("users.title")}
        columns={[
          { key: "name", header: t("users.name"), cell: name },
          { key: "role", header: t("users.role"), cell: (row) => t(`roles.${row.role}`) },
          { key: "login", header: t("users.login"), cell: (row) => <span className="tabular-nums">{login(row)}</span> },
          {
            key: "status",
            header: t("users.status"),
            cell: (row) => (
              <div className="grid justify-items-start gap-1">
                {status(row)}
                <span className="text-xs text-muted-foreground">{lastLogin(row)}</span>
              </div>
            ),
          },
        ]}
        card={(row) => (
          <div className="grid grid-cols-1 gap-1">
            <div className="flex items-center justify-between gap-2">
              <p className="truncate font-medium">{name(row)}</p>
              {status(row)}
            </div>
            <p className="text-sm text-muted-foreground">
              {t(`roles.${row.role}`)} · <span className="tabular-nums">{login(row)}</span>
            </p>
            <p className="text-xs text-muted-foreground">{lastLogin(row)}</p>
          </div>
        )}
      />
      {users.length === 1 && (
        <EmptyState icon={Users} title={t("users.onlyYou")} action={addButton} className="mt-4" />
      )}
    </>
  );
}
