"use client";

import Link from "next/link";
import { TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { SubmitButton } from "@/components/shared/submit-button";
import { UseCustomerButton } from "@/features/enquiries/components/use-customer-button";
import type { DuplicateMatch } from "../queries";
import { RestoreCustomerButton } from "./delete-restore";

/**
 * "Is this the same customer?" A warning, not a block (PHASE1_PLAN §3, default 4): open the
 * customer who has this number, or save anyway. The owner can bring a deleted match back.
 * Adding from an enquiry, the customer who is there can take the enquiry instead.
 */
export function DuplicateWarning({
  matches,
  confirmLabel,
  pending,
  canRestore,
  enquiryId,
}: {
  matches: DuplicateMatch[];
  confirmLabel: string;
  pending: boolean;
  canRestore: boolean;
  enquiryId?: string;
}) {
  const t = useTranslations("customers");
  if (matches.length === 0) return null;

  return (
    <div role="alert" className="grid gap-3 rounded-xl bg-amber-50 p-4 text-amber-950 ring-1 ring-amber-600/30">
      <p className="flex items-center gap-2 font-semibold">
        <TriangleAlert className="size-5 shrink-0 text-amber-700" aria-hidden />
        {t("duplicateTitle")}
      </p>
      <ul className="grid gap-2">
        {matches.map((match) => (
          <li key={match.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <span className="text-sm">
              {match.deleted
                ? t("duplicateDeleted", { name: match.name })
                : match.reason === "phone"
                  ? t("duplicatePhone", { name: match.name })
                  : t("duplicateGstin", { name: match.name })}
              {match.city && <span className="text-amber-900/70"> · {match.city}</span>}
            </span>
            {match.deleted && canRestore ? (
              <RestoreCustomerButton id={match.id} name={match.name} />
            ) : enquiryId && !match.deleted ? (
              <UseCustomerButton enquiryId={enquiryId} customerId={match.id} />
            ) : (
              <Link
                href={`/customers/${match.id}`}
                className="inline-flex min-h-11 items-center text-sm font-medium text-primary underline-offset-4 hover:underline"
              >
                {t("open", { name: match.name })}
              </Link>
            )}
          </li>
        ))}
      </ul>
      <div>
        <SubmitButton name="confirmDuplicate" value="1" variant="outline" pending={pending} className="bg-white">
          {confirmLabel}
        </SubmitButton>
      </div>
    </div>
  );
}
