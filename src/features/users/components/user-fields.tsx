"use client";

import { useTranslations } from "next-intl";
import { FormField, describedBy } from "@/components/shared/form-field";
import { PhoneInput } from "@/components/shared/phone-input";
import { useFieldIds } from "@/components/shared/use-form";
import { Input } from "@/components/ui/input";
import { LANGUAGES, ROLES } from "../schemas";

export type UserValues = { name: string; phone: string; email: string; role: string; language: string };

/** Name, login (mobile or email), role cards and screen language: shared by Add and Edit. */
export function UserFields({
  values,
  errors,
  lockRole = false,
}: {
  values: UserValues;
  errors: Record<string, string>;
  /** Your own role can't be changed (there must always be an owner). */
  lockRole?: boolean;
}) {
  const t = useTranslations("users");
  const tc = useTranslations("common");
  const tRoles = useTranslations("roles");
  const tHints = useTranslations("roleHints");
  const tLang = useTranslations("languages");
  const fid = useFieldIds();

  return (
    <>
      <FormField id={fid("name")} label={t("name")} error={errors.name}>
        <Input
          id={fid("name")}
          name="name"
          defaultValue={values.name}
          required
          maxLength={100}
          autoComplete="off"
          aria-invalid={!!errors.name}
          aria-describedby={describedBy(fid("name"), undefined, errors.name)}
        />
      </FormField>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id={fid("phone")} label={t("phone")} hint={t("phoneHint")} error={errors.phone}>
          <PhoneInput
            id={fid("phone")}
            name="phone"
            defaultValue={values.phone}
            autoComplete="off"
            aria-invalid={!!errors.phone}
            aria-describedby={describedBy(fid("phone"), t("phoneHint"), errors.phone)}
          />
        </FormField>
        <FormField id={fid("email")} label={t("email")} hint={t("emailHint")} optionalLabel={tc("optional")} error={errors.email}>
          <Input
            id={fid("email")}
            name="email"
            type="email"
            inputMode="email"
            autoComplete="off"
            maxLength={191}
            defaultValue={values.email}
            aria-invalid={!!errors.email}
            aria-describedby={describedBy(fid("email"), t("emailHint"), errors.email)}
          />
        </FormField>
      </div>

      <fieldset className="grid gap-2" aria-describedby={errors.role ? fid("role-error") : lockRole ? fid("role-hint") : undefined}>
        <legend className="mb-1.5 text-sm font-medium">{t("role")}</legend>
        {lockRole && <input type="hidden" name="role" value={values.role} />}
        <div className="grid gap-2 sm:grid-cols-2">
          {ROLES.map((role) => (
            <label
              key={role}
              className="flex min-h-11 cursor-pointer gap-3 rounded-lg border bg-card p-3 transition-colors has-checked:border-primary has-checked:bg-secondary/70 has-disabled:cursor-default has-disabled:opacity-60"
            >
              <input
                type="radio"
                name={lockRole ? undefined : "role"}
                value={role}
                defaultChecked={values.role === role}
                disabled={lockRole}
                className="mt-0.5 size-5 shrink-0 accent-primary"
              />
              <span>
                <span className="block font-medium">{tRoles(role)}</span>
                <span className="block text-sm text-muted-foreground">{tHints(role)}</span>
              </span>
            </label>
          ))}
        </div>
        {errors.role ? (
          <p id={fid("role-error")} role="alert" className="text-sm text-destructive">
            {errors.role}
          </p>
        ) : lockRole ? (
          <p id={fid("role-hint")} className="text-sm text-muted-foreground">
            {t("selfRoleHint")}
          </p>
        ) : null}
      </fieldset>

      <fieldset className="grid gap-2">
        <legend className="mb-1.5 text-sm font-medium">{t("language")}</legend>
        <div className="flex flex-wrap gap-2">
          {LANGUAGES.map((language) => (
            <label
              key={language}
              lang={language === "TA" ? "ta" : "en"}
              className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border bg-card px-4 transition-colors has-checked:border-primary has-checked:bg-secondary/70"
            >
              <input
                type="radio"
                name="language"
                value={language}
                defaultChecked={values.language === language}
                className="size-5 accent-primary"
              />
              {tLang(language)}
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );
}
