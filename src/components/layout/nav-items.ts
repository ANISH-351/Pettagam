import type { LucideIcon } from "lucide-react";
import {
  Banknote,
  CalendarCheck,
  ClipboardList,
  FileText,
  History,
  House,
  IndianRupee,
  ListChecks,
  MessageSquarePlus,
  Package,
  ReceiptText,
  Settings,
  Users,
  Wallet,
} from "lucide-react";
import type { Role } from "@/generated/prisma/enums";
import { can, type Permission } from "@/lib/permissions";

export type NavKey =
  | "home"
  | "summary"
  | "customers"
  | "enquiries"
  | "items"
  | "quotes"
  | "followUps"
  | "orders"
  | "money"
  | "invoices"
  | "payments"
  | "cheques"
  | "settings"
  | "activity";

export type NavItem = {
  key: NavKey;
  href: string;
  icon: LucideIcon;
  permission?: Permission;
  /** false until that module is built; the item shows "Soon" and doesn't navigate. */
  ready: boolean;
  /** Items with the same group sit together in the sidebar. */
  group: number;
};

/** Numbers shown on menu items: how many need attention. */
export type NavCounts = Partial<Record<NavKey, number>>;
/** What such a number means, for people who hear the menu: a key of `nav`. */
export const countLabel = (key: NavKey) => (key === "cheques" ? "chequesDue" : "followUpsDue");

export const NAV_ITEMS: NavItem[] = [
  { key: "home", href: "/", icon: House, ready: true, group: 0 },
  { key: "summary", href: "/summary", icon: ListChecks, permission: "summary.view", ready: true, group: 0 },
  { key: "customers", href: "/customers", icon: Users, permission: "customers.view", ready: true, group: 1 },
  { key: "enquiries", href: "/enquiries", icon: MessageSquarePlus, permission: "enquiries.manage", ready: true, group: 1 },
  { key: "items", href: "/items", icon: Package, permission: "items.view", ready: true, group: 1 },
  { key: "quotes", href: "/quotes", icon: FileText, permission: "quotations.view", ready: true, group: 2 },
  { key: "followUps", href: "/follow-ups", icon: CalendarCheck, permission: "followUps.view", ready: true, group: 2 },
  { key: "orders", href: "/orders", icon: ClipboardList, permission: "orders.view", ready: true, group: 2 },
  { key: "money", href: "/money", icon: IndianRupee, permission: "payments.view", ready: true, group: 3 },
  { key: "invoices", href: "/invoices", icon: ReceiptText, permission: "invoices.view", ready: true, group: 3 },
  { key: "payments", href: "/payments", icon: Wallet, permission: "payments.view", ready: true, group: 3 },
  { key: "cheques", href: "/cheques", icon: Banknote, permission: "cheques.manage", ready: true, group: 3 },
  { key: "settings", href: "/settings", icon: Settings, permission: "settings.manage", ready: true, group: 4 },
  { key: "activity", href: "/activity", icon: History, permission: "activity.view", ready: true, group: 4 },
];

/** Items that can sit in the phone's bottom bar; their short labels are in messages "bottomNav". */
export type BottomNavKey = "home" | "customers" | "quotes" | "followUps" | "orders" | "money" | "invoices" | "cheques";

/** Mobile bottom bar: at most 5 items, chosen per role (PHASE1_PLAN §6). */
const BOTTOM_NAV: Record<Role, BottomNavKey[]> = {
  OWNER: ["home", "customers", "quotes", "orders", "money"],
  SALES: ["home", "customers", "quotes", "followUps", "orders"],
  ACCOUNTS: ["home", "customers", "money", "invoices", "cheques"],
  SUPERVISOR: ["home", "orders"],
};

export function navFor(role: Role): NavItem[] {
  return NAV_ITEMS.filter((item) => !item.permission || can(role, item.permission));
}

export function bottomNavFor(role: Role): (NavItem & { key: BottomNavKey })[] {
  const allowed = navFor(role);
  return BOTTOM_NAV[role].flatMap((key) =>
    allowed.filter((item): item is NavItem & { key: BottomNavKey } => item.key === key),
  );
}

export function isActivePath(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Screens reached from the tabs of a bottom-bar item: its button stays lit on them too. */
const ALSO_UNDER: Partial<Record<BottomNavKey, NavKey>> = { customers: "enquiries", quotes: "followUps", money: "payments" };

/** `bar` is the whole bar: a screen with a button of its own there lights that one only. */
export function isActiveInBottomBar(
  pathname: string,
  item: { key: BottomNavKey; href: string },
  bar: readonly NavItem[],
): boolean {
  if (isActivePath(pathname, item.href)) return true;
  const also = NAV_ITEMS.find((other) => other.key === ALSO_UNDER[item.key]);
  return also !== undefined && isActivePath(pathname, also.href) && !bar.some((other) => other.key === also.key);
}

export const SIDEBAR_COOKIE = "sidebar_collapsed";
