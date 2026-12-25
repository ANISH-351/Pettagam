import { getTranslations } from "next-intl/server";
import { NoAccess } from "@/components/shared/no-access";
import { PageHeader } from "@/components/shared/page-header";
import { ResetOnHide } from "@/components/shared/reset-on-hide";
import { NewUserForm } from "@/features/users/components/new-user-form";
import { can } from "@/lib/permissions";
import { getAppContext } from "@/server/auth/current-user";

export default async function NewUserPage() {
  const { user } = await getAppContext();
  if (!can(user.role, "users.manage")) return <NoAccess />;
  const t = await getTranslations("users");

  return (
    <>
      <PageHeader title={t("add")} back={{ href: "/settings/users", label: t("title") }} />
      {/* Coming back here starts a fresh form; the temporary password is not kept on screen. */}
      <ResetOnHide>
        <NewUserForm />
      </ResetOnHide>
    </>
  );
}
