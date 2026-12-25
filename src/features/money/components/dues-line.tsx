"use client";

import { useEffect, useState } from "react";
import { TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { formatMoney, toDec } from "@/lib/money";
import { cn } from "@/lib/utils";
import { customerDuesAction } from "../actions";

type Found = { customerId: string; dues: Awaited<ReturnType<typeof customerDuesAction>> };

/** "Owes ₹2,65,410, ₹86,400 of it is 105 days overdue": while a quotation or an order is written. It warns only. */
export function DuesLine({ customerId }: { customerId: string }) {
  const t = useTranslations("money");
  const [found, setFound] = useState<Found | null>(null);
  useEffect(() => {
    let wanted = true;
    customerDuesAction(customerId)
      .then((dues) => wanted && setFound({ customerId, dues }))
      .catch(() => undefined); // no connection: the form works without this line
    return () => {
      wanted = false;
    };
  }, [customerId]);

  const dues = found?.customerId === customerId ? found.dues : null;
  const late = dues !== null && !toDec(dues.overdue).isZero();
  return (
    <p role="status" className={cn("flex gap-2 text-sm tabular-nums empty:hidden", late ? "text-red-700" : "text-muted-foreground")}>
      {dues && (
        <>
          {late && <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />}
          <span>
            {late
              ? t("owesLate", { total: formatMoney(dues.total), overdue: formatMoney(dues.overdue), days: dues.days })
              : t("owesOnly", { total: formatMoney(dues.total) })}
          </span>
        </>
      )}
    </p>
  );
}
