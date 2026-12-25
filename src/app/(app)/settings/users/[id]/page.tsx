import Link from "next/link";
import { notFound } from "next/navigation";
import { KeyRound } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { FormSection } from "@/components/shared/form-field";
import { NoAccess } from "@/components/shared/no-access";
import { PageHeader } from "@/components/shared/page-header";
import { ResetOnHide } from "@/components/shared/reset-on-hide";
import { StatusBadge } from "@/components/shared/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { History } from "@/features/activity/components/history";
import { EditUserForm } from "@/features/users/components/edit-user-form";
import { UserAccess } from "@/features/users/components/user-access";
import { openFollowUpsOf } from "@/features/follow-ups/queries";
import { formatDateTime } from "@/lib/dates";
import { can } from "@/lib/permissions";
import { getAppContext } from "@/server/auth/current-user";

export default async function EditUserPage({ params }: PageProps<"/settings/users/[id]">) {
  const { user, db } = await getAppContext();
  if (!can(user.role, "users.manage")) return <NoAccess />;
  const { id } = await params;
  const t = await getTranslations();

  const target = await db.user.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      phone: true,
      email: true,
      role: true,
      language: true,
      isActive: true,
      lastLoginAt: true,
    },
  });
  if (!target) notFound();
  const isSelf = target.id === user.id;
  const openFollowUps = isSelf ? 0 : await openFollowUpsOf(db, target.id);

  return (
    <div className="grid gap-5">
      <PageHeader
        title={target.name}
        description={
          <span className="flex flex-wrap items-center gap-2">
            {target.isActive ? (
              <StatusBadge tone="green">{t("users.active")}</StatusBadge>
            ) : (
              <StatusBadge tone="grey">{t("users.inactive")}</StatusBadge>
            )}
            <span>
              {target.lastLoginAt
                ? t("users.lastLogin", { when: formatDateTime(target.lastLoginAt) })
                : t("users.neverLoggedIn")}
            </span>
          </span>
        }
        back={{ href: "/settings/users", label: t("users.title") }}
        className="mb-0"
      />

      <EditUserForm
        id={target.id}
        isSelf={isSelf}
        saved={{
          name: target.name,
          phone: target.phone ?? "",
          email: target.email ?? "",
          role: target.role,
          language: target.language,
        }}
      />

      {isSelf ? (
        <FormSection title={t("users.accessSection")}>
          <p className="text-sm text-muted-foreground">{t("users.ownAccount")}</p>
          <div>
            <Link href="/change-password" className={buttonVariants({ variant: "outline" })}>
              <KeyRound aria-hidden />
              {t("auth.changePassword.title")}
            </Link>
          </div>
        </FormSection>
      ) : (
        // A new temporary password is shown once: not again when someone comes back to this page.
        <ResetOnHide>
          <UserAccess userId={target.id} name={target.name} isActive={target.isActive} openFollowUps={openFollowUps} />
        </ResetOnHide>
      )}

      <History entityType="user" entityId={target.id} title={t("users.history")} />
    </div>
  );
}
