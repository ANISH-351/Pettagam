import type { Role } from "@/generated/prisma/enums";
import { can } from "@/lib/permissions";
import type { CustomerFormScope } from "./components/customer-form";

/** Which part of the customer form a role may fill in when adding (null: may not add). */
export function createScope(role: Role): CustomerFormScope | null {
  if (!can(role, "customers.create")) return null;
  return can(role, "customers.editCredit") ? "all" : "details";
}

/** Which part a role may change when editing (null: may not edit). */
export function editScope(role: Role): CustomerFormScope | null {
  const details = can(role, "customers.edit");
  const credit = can(role, "customers.editCredit");
  if (details) return credit ? "all" : "details";
  return credit ? "credit" : null;
}
