"use client";

import { useId } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { followUpsHref, MINE, type FollowUpListView } from "../list-url";

/** Owner: whose follow-ups the list and its counts show. */
export function PersonFilter({
  view,
  me,
  people,
}: {
  view: FollowUpListView;
  me: string;
  people: { id: string; name: string; isActive: boolean }[];
}) {
  const t = useTranslations("followUps");
  const id = useId();
  const router = useRouter();
  return (
    <div className="flex items-center gap-3">
      <Label htmlFor={id} className="shrink-0">{t("person")}</Label>
      <NativeSelect
        id={id}
        key={view.person} // an older copy of this screen shows its own choice again
        defaultValue={view.person}
        onChange={(event) => router.push(followUpsHref({ ...view, person: event.target.value, page: 1 }))}
        className="min-w-0 flex-1 sm:w-64 sm:flex-none"
      >
        <NativeSelectOption value="">{t("everyone")}</NativeSelectOption>
        <NativeSelectOption value={MINE}>{t("mine")}</NativeSelectOption>
        {people
          .filter((person) => person.id !== me)
          .map((person) => (
            <NativeSelectOption key={person.id} value={person.id}>
              {person.isActive ? person.name : t("loginOff", { name: person.name })}
            </NativeSelectOption>
          ))}
      </NativeSelect>
    </div>
  );
}
