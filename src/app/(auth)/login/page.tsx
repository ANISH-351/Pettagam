import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { LoginForm } from "@/features/auth/components/login-form";
import { getCurrentUser } from "@/server/auth/current-user";

// Reads the session (and the URL) before rendering; a small page, so it may block.
export const instant = false;

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const user = await getCurrentUser();
  if (user) redirect(user.mustChangePassword ? "/change-password" : "/");

  const { next } = await searchParams;
  const t = await getTranslations("auth.login");

  return (
    <div className="w-full max-w-sm">
      <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
      <p className="mt-1 mb-5 text-muted-foreground">{t("tagline")}</p>
      <LoginForm next={typeof next === "string" ? next : undefined} />
      <p className="mt-4 text-center text-sm text-muted-foreground">{t("forgot")}</p>
    </div>
  );
}
