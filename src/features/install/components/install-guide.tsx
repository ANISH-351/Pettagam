"use client";

import { useSyncExternalStore } from "react";
import { CircleCheck, EllipsisVertical, MonitorDown, Plus, Share, Smartphone, SquarePlus } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { deviceOf, type Device } from "../device";
import { installPrompt } from "../prompt";

const never = () => () => undefined;
const isApp = () =>
  window.matchMedia("(display-mode: standalone)").matches || ("standalone" in navigator && navigator.standalone === true);

const STEPS = {
  android: [EllipsisVertical, SquarePlus, Smartphone],
  iphone: [Share, SquarePlus, Plus],
} as const;

/** One button where the browser can do it, otherwise the steps for this phone; on a computer the way to the phone. */
export function InstallGuide({ device: guessed, address, code }: { device: Device; address: string; code: React.ReactNode }) {
  const t = useTranslations("install");
  const device = useSyncExternalStore(
    never,
    () => deviceOf(navigator.userAgent, navigator.maxTouchPoints),
    () => guessed,
  );
  const installed = useSyncExternalStore(never, isApp, () => false);
  const ready = useSyncExternalStore(installPrompt.subscribe, installPrompt.isReady, () => false);

  if (installed) {
    return (
      <div className="flex max-w-xl items-start gap-3 rounded-xl bg-card p-4 ring-1 ring-foreground/10">
        <CircleCheck className="mt-0.5 size-5 shrink-0 text-emerald-700" aria-hidden />
        <div>
          <p className="font-medium">{t("alreadyTitle")}</p>
          <p className="text-sm text-muted-foreground">{t("alreadyText")}</p>
        </div>
      </div>
    );
  }

  const button = ready && (
    <Button
      size="lg"
      className="w-full sm:w-auto"
      variant={device === "computer" ? "outline" : "default"}
      onClick={async () => {
        if (await installPrompt.ask()) toast.success(t("done"));
      }}
    >
      {device === "computer" ? <MonitorDown aria-hidden /> : <Smartphone aria-hidden />}
      {t(device === "computer" ? "buttonComputer" : "button")}
    </Button>
  );

  if (device === "computer") {
    return (
      <div className="grid max-w-xl gap-4 rounded-xl bg-card p-4 ring-1 ring-foreground/10 sm:grid-cols-[auto_1fr] sm:items-center sm:gap-6">
        <div className="w-44 justify-self-center">{code}</div>
        <div className="grid justify-items-start gap-3">
          <p>{t("scan")}</p>
          <p className="font-medium break-all">{address}</p>
          {button}
        </div>
      </div>
    );
  }

  return (
    <div className="grid max-w-xl gap-4 rounded-xl bg-card p-4 ring-1 ring-foreground/10">
      {button || (
        <ol className="grid gap-4">
          {STEPS[device].map((Icon, index) => (
            <li key={index} className="flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
                <Icon className="size-5" aria-hidden />
              </span>
              <span className="min-w-0 pt-2">
                {index + 1}. {t(`${device}.step${(index + 1) as 1 | 2 | 3}`)}
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
