import type { LucideIcon } from "lucide-react";
import {
  Banknote,
  BellRing,
  CheckCheck,
  Circle,
  FileSpreadsheet,
  Flag,
  ImageMinus,
  ImageUp,
  KeyRound,
  Link2Off,
  LogIn,
  LogOut,
  MessageCircle,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  Undo2,
  UserCheck,
  UserX,
} from "lucide-react";
import { getTranslations } from "next-intl/server";
import { DateText } from "@/components/shared/text-formats";
import { formatDate, formatWithWeekday, parseISODate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { formatPhone } from "@/lib/phone";
import en from "../../../../messages/en.json";
import type { ActivityRow } from "../queries";

const ICONS: Record<string, LucideIcon> = {
  create: Plus,
  update: Pencil,
  delete: Trash2,
  login: LogIn,
  logout: LogOut,
  password_change: KeyRound,
  password_reset: KeyRound,
  deactivate: UserX,
  activate: UserCheck,
  logo_upload: ImageUp,
  logo_remove: ImageMinus,
  restore: RotateCcw,
  status: Flag,
  import: FileSpreadsheet,
  import_create: Plus,
  import_fill: Pencil,
  undo_import: Undo2,
  whatsapp: MessageCircle,
  version_discard: Undo2,
  link_off: Link2Off,
  rates_checked: CheckCheck,
  given: CheckCheck,
  old_due: Plus,
  reminder: BellRing,
  cheque: Banknote,
  cheque_back: Undo2,
};

/** A line of a document is logged as "line:<item name>"; on an order quantity and rate stand apart. */
const LINE = "line:";
const LINE_QTY = "qty:";
const LINE_RATE = "rate:";
/** What a receipt pays on a bill: "bill:INV-2627-0004". */
const BILL = "bill:";
const MONEY = ["creditLimit", "defaultRate", "grandTotal", "amount", "amountPaid", "tdsAmount", "discountAmount"];
const DATES = ["quoteDate", "validUntil", "orderDate", "deliveryDate", "paymentDate", "invoiceDate", "chequeDate", "depositedOn", "clearedOn", "bouncedOn"];

type SentenceKey = keyof typeof en.activity.sentences;
type FieldKey = keyof typeof en.activity.fields;
type EntityKey = keyof typeof en.activity.entities;
type StateKey = keyof typeof en.states;
type UnitKey = keyof typeof en.units;
type SourceKey = keyof typeof en.enquiries.sources;
type StatusKey = keyof typeof en.enquiries.statuses;
type LostReasonKey = keyof typeof en.enquiries.lostReasons;

const FOLLOW_UP_STATUS = { OPEN: "openBadge", DONE: "doneBadge", CANCELLED: "notNeededBadge" } as const;

const isKey = <T extends object>(object: T, key: string): key is Extract<keyof T, string> =>
  Object.hasOwn(object, key);

type ChangeList = [field: string, before: unknown, after: unknown][];

/** `changes` is stored as { field: [old, new] }; anything else is ignored. */
function readChanges(changes: unknown): ChangeList {
  if (!changes || typeof changes !== "object" || Array.isArray(changes)) return [];
  return Object.entries(changes).flatMap(([field, pair]) =>
    Array.isArray(pair) && pair.length === 2 ? [[field, pair[0], pair[1]] as ChangeList[number]] : [],
  );
}

/** One activity entry per row: a sentence, the time, and (for edits) what changed. */
export async function ActivityList({ rows }: { rows: ActivityRow[] }) {
  const t = await getTranslations();
  const tc = await getTranslations("common");

  const fieldLabel = (field: string) => {
    if (field.startsWith(LINE)) return field.slice(LINE.length);
    if (field.startsWith(LINE_QTY)) return t("activity.lineQty", { name: field.slice(LINE_QTY.length) });
    if (field.startsWith(LINE_RATE)) return t("activity.lineRate", { name: field.slice(LINE_RATE.length) });
    if (field.startsWith(BILL)) return field.slice(BILL.length);
    return isKey(en.activity.fields, field) ? t(`activity.fields.${field as FieldKey}`) : field;
  };

  const showValue = (field: string, value: unknown, entityType?: string): string => {
    if (value === null || value === undefined || value === "") return t("common.empty");
    if (typeof value === "boolean") return value ? t("common.yes") : t("common.no");
    const text = String(value);
    if (field === "stateCode" && isKey(en.states, text)) return t(`states.${text as StateKey}`);
    if (field === "role" && isKey(en.roles, text)) return t(`roles.${text}`);
    if ((field === "language" || field === "docLanguage") && (text === "EN" || text === "TA")) {
      return t(`languages.${text}`);
    }
    if ((field === "phone" || field === "whatsappPhone" || field === "sentTo") && text.startsWith("+91")) return formatPhone(text);
    if (MONEY.includes(field) || field.startsWith(BILL)) return formatMoney(text);
    if (DATES.includes(field) || (field === "dueDate" && entityType === "invoice")) {
      const date = parseISODate(text.slice(0, 10));
      return date ? formatDate(date) : text;
    }
    if (field === "unit" && isKey(en.units, text)) return t(`units.${text as UnitKey}`);
    if (field === "gstRate") return `${text}%`;
    if (field === "source" && isKey(en.enquiries.sources, text)) return t(`enquiries.sources.${text as SourceKey}`);
    if (field === "dueDate") {
      const date = parseISODate(text.slice(0, 10));
      return date ? formatWithWeekday(date, tc) : text;
    }
    if (entityType === "followUp" && field === "status" && isKey(FOLLOW_UP_STATUS, text)) {
      return t(`followUps.${FOLLOW_UP_STATUS[text]}`);
    }
    if (entityType === "quotation" && field === "status" && isKey(en.quotations.states, text)) {
      return t(`quotations.states.${text}`);
    }
    if (entityType === "order" && field === "status" && isKey(en.orders.states, text)) return t(`orders.states.${text}`);
    if (entityType === "payment" && field === "status" && isKey(en.payments.states, text)) return t(`payments.states.${text}`);
    if (entityType === "invoice" && field === "status" && isKey(en.invoices.kept, text)) return t(`invoices.kept.${text}`);
    if (field === "cheque" && isKey(en.cheques.states, text)) return t(`cheques.states.${text}`);
    if (field === "mode" && isKey(en.payments.modes, text)) return t(`payments.modes.${text}`);
    if (field === "status" && isKey(en.enquiries.statuses, text)) return t(`enquiries.statuses.${text as StatusKey}`);
    if (field === "lostReason" && isKey(en.enquiries.lostReasons, text)) {
      return t(`enquiries.lostReasons.${text as LostReasonKey}`);
    }
    return text.length > 80 ? `${text.slice(0, 80)}…` : text;
  };

  /** For a status change, what it became: "Quoted", "Lost: Price too high", or "Cancelled: Buyer cancelled". */
  const newStatus = (changes: ChangeList, entityType: string): string => {
    const after = (name: string) => changes.find(([field]) => field === name)?.[2];
    const reason = after("lostReason") ? showValue("lostReason", after("lostReason")) : after("cancelReason");
    return [showValue("status", after("status"), entityType), ...(reason ? [showValue("cancelReason", reason)] : [])].join(": ");
  };

  /** Where a cheque stands now: "Bounced: Not enough money". */
  const chequeState = (changes: ChangeList): string => {
    const after = (name: string) => changes.find(([field]) => field === name)?.[2];
    const reason = after("cheque") === "BOUNCED" ? after("bounceReason") : null;
    return [showValue("cheque", after("cheque")), ...(reason ? [showValue("bounceReason", reason)] : [])].join(": ");
  };

  /** A follow-up says it in its own words: "Priya finished the follow-up with Meena Tex: No answer". */
  const followUpSentence = (changes: ChangeList): SentenceKey => {
    const after = (name: string) => changes.find(([field]) => field === name)?.[2];
    if (after("status") === "DONE") return "followUpDone";
    if (after("status") === "OPEN") return "followUpOpen";
    if (after("outcome")) return "followUpNotNeeded";
    return after("quotation") ? "followUpClosedQuote" : "followUpClosed";
  };

  return (
    <ol className="divide-y">
      {rows.map((row) => {
        const Icon = ICONS[row.action] ?? Circle;
        const who = row.user?.name ?? t("common.system");
        const entity = isKey(en.activity.entities, row.entityType)
          ? t(`activity.entities.${row.entityType as EntityKey}`)
          : row.entityType;
        const changes = readChanges(row.changes);
        const status =
          row.action === "status"
            ? newStatus(changes, row.entityType)
            : row.action === "cheque" || row.action === "cheque_back"
              ? chequeState(changes)
              : "";
        const outcome = showValue("outcome", changes.find(([field]) => field === "outcome")?.[2]);
        const values = { who, entity, label: row.entityLabel ?? "", action: row.action, status, outcome };
        const key =
          row.entityType === "followUp" && row.action === "status"
            ? followUpSentence(changes)
            : row.entityType === "summary" && row.action === "whatsapp"
              ? "summarySent"
              : row.action;
        const sentence = isKey(en.activity.sentences, key)
          ? t(`activity.sentences.${key as SentenceKey}`, values)
          : t("activity.sentences.other", values);

        return (
          <li key={row.id} className="flex gap-3 px-4 py-3.5">
            <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <Icon className="size-4" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm wrap-anywhere">{sentence}</p>
              <DateText value={row.createdAt} withTime className="text-xs text-muted-foreground" />
              {changes.length > 0 && (
                <details className="group mt-1.5">
                  <summary className="inline-flex min-h-8 cursor-pointer items-center text-sm font-medium text-primary select-none">
                    {t("activity.changeCount", { count: changes.length })}
                  </summary>
                  <dl className="mt-1.5 grid gap-2 rounded-lg bg-muted/60 p-3 text-sm">
                    {changes.map(([field, before, after]) => (
                      <div key={field} className="grid gap-0.5">
                        <dt className="text-xs font-medium text-muted-foreground">{fieldLabel(field)}</dt>
                        <dd className="wrap-anywhere">
                          <span className="text-muted-foreground line-through decoration-muted-foreground/50">
                            {showValue(field, before, row.entityType)}
                          </span>
                          <span aria-hidden className="px-1.5 text-muted-foreground">
                            →
                          </span>
                          <span className="font-medium">{showValue(field, after, row.entityType)}</span>
                        </dd>
                      </div>
                    ))}
                  </dl>
                </details>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
