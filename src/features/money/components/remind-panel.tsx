"use client";

import { useState } from "react";
import Link from "next/link";
import { BellRing, CalendarPlus, TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { BottomPanel, PANEL_FORM, PanelBody, PanelFooter } from "@/components/shared/bottom-panel";
import { FormBanner } from "@/components/shared/form-field";
import { useUrlPanelFor } from "@/components/shared/use-url-panel";
import { Button, buttonVariants } from "@/components/ui/button";
import { LanguageChoice, MessageField, NoMobile, OpenWhatsApp, useMessage, useNewTabForm } from "@/features/documents/components/send-parts";
import { invoiceHref } from "@/features/invoices/list-url";
import { fillTemplate } from "@/features/messages/placeholders";
import { formatMoney } from "@/lib/money";
import { formatPhone } from "@/lib/phone";
import type { Reminder, ReminderTexts } from "../remind";
import type { RemindFrom, RemindProblem } from "../reminder";

/** Opens the reminder of a customer: `?remind=<customer id>`. The screen needs a <RemindPanel>. */
export function RemindButton({
  customer,
  variant = "outline",
  size,
  className,
}: { customer: { id: string; name: string } } & Pick<React.ComponentProps<typeof Button>, "variant" | "size" | "className">) {
  const t = useTranslations("money");
  const { show } = useUrlPanelFor("remind");
  return (
    <Button type="button" variant={variant} size={size} className={className} aria-label={t("remindName", { name: customer.name })} onClick={() => show(customer.id)}>
      <BellRing aria-hidden />
      {t("remind")}
    </Button>
  );
}

type PanelProps = {
  reminders: Reminder[];
  texts: ReminderTexts;
  from: RemindFrom;
  /** Why the last try didn't work. */
  problem: RemindProblem | null;
};

export function RemindPanel({ reminders, texts, from, problem }: PanelProps) {
  const t = useTranslations("money");
  const ts = useTranslations("sending");
  const { id, close } = useUrlPanelFor("remind");
  const reminder = reminders.find(({ customer }) => customer.id === id);
  return (
    <BottomPanel
      open={reminder !== undefined}
      onClose={close}
      title={t("remindTitle")}
      description={
        reminder &&
        (reminder.phone ? ts("sendTo", { name: reminder.customer.name, phone: formatPhone(reminder.phone) }) : reminder.customer.name)
      }
    >
      {/* The amount in the key: after a payment the text starts afresh. */}
      {reminder && <RemindForm key={`${reminder.customer.id}:${reminder.amount}`} {...{ reminder, texts, from, problem }} onDone={close} />}
    </BottomPanel>
  );
}

function RemindForm({
  reminder: { customer, invoiceId, phone, language: first, amount, overdue, values, notGiven, remindedToday },
  texts,
  from,
  problem,
  onDone,
}: Omit<PanelProps, "reminders"> & { reminder: Reminder; onDone: () => void }) {
  const t = useTranslations("money");
  const [language, setLanguage] = useState(first);
  const { edited, setEdited } = useMessage();
  const openTab = useNewTabForm(onDone);
  const original = fillTemplate("PAYMENT_REMINDER", texts[language], values[language]);
  // Either of the two leads to the page.
  const link = values[language].link;
  const nothing = amount === "";
  return (
    <form method="post" action={`/api/customers/${customer.id}/remind`} target="_blank" className={PANEL_FORM} onSubmit={openTab}>
      <input type="hidden" name="amount" value={amount} />
      <input type="hidden" name="from" value={from} />
      {invoiceId && <input type="hidden" name="invoiceId" value={invoiceId} />}
      <PanelBody>
        <FormBanner message={problem ? t(`problems.${problem}`) : undefined} />
        {nothing ? (
          <p>{t(notGiven.length > 0 ? "onlyNotGiven" : "problems.nothingOpen")}</p>
        ) : (
          <p className="tabular-nums">
            <span className="text-lg font-semibold">{formatMoney(amount)}</span>{" "}
            <span className="text-sm text-muted-foreground">{t(overdue ? "asksOverdue" : "asksOpen", { date: values[language].due_date })}</span>
          </p>
        )}
        {notGiven.length > 0 && (
          <div className="grid gap-1 rounded-lg bg-amber-50 p-3 text-sm text-amber-950 ring-1 ring-amber-600/30">
            <p className="flex gap-2">
              <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-700" aria-hidden />
              {t("notGiven", { count: notGiven.length })}
            </p>
            <ul className="flex flex-wrap gap-x-4 pl-6">
              {notGiven.map((bill) => (
                <li key={bill.id}>
                  <Link href={invoiceHref(bill.id)} className="inline-block py-2.5 font-medium underline underline-offset-4">
                    {bill.number}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
        {remindedToday && !nothing && (
          <p className="rounded-lg bg-secondary px-3 py-2.5 text-sm text-secondary-foreground">{t("remindedTodayAlready")}</p>
        )}
        {nothing ? null : phone ? (
          <>
            <LanguageChoice value={language} onChange={setLanguage} />
            <MessageField language={language} original={original} link={link} edited={edited} setEdited={setEdited} />
          </>
        ) : (
          <NoMobile customer={customer} />
        )}
        <Link
          href={`/customers/${customer.id}?tab=followUps&add=1&note=askPayment`}
          className={buttonVariants({ variant: "ghost", className: "-ml-2 justify-self-start px-2" })}
        >
          <CalendarPlus aria-hidden />
          {t("promised")}
        </Link>
      </PanelBody>
      {phone && !nothing && (
        <PanelFooter>
          <OpenWhatsApp />
        </PanelFooter>
      )}
    </form>
  );
}
