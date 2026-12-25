"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { Input } from "@/components/ui/input";

/** Password field with a show / hide button (typing on a phone keyboard is error-prone). */
export function PasswordInput(props: Omit<React.ComponentProps<typeof Input>, "type">) {
  const [visible, setVisible] = useState(false);
  const t = useTranslations("auth.login");
  const input = useRef<HTMLInputElement>(null);

  // Next keeps recently visited pages alive in the background. Wipe the typed password (and
  // hide it again) as soon as this page is left, so it does not linger there.
  useLayoutEffect(() => {
    const element = input.current;
    return () => {
      if (element) element.value = "";
      setVisible(false);
    };
  }, []);

  return (
    <div className="relative">
      <Input {...props} ref={input} type={visible ? "text" : "password"} className="pr-12" />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? t("hidePassword") : t("showPassword")}
        aria-pressed={visible}
        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-lg text-muted-foreground hover:text-foreground"
      >
        {visible ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
      </button>
    </div>
  );
}
