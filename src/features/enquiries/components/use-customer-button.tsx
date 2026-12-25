"use client";

import { useTransition } from "react";
import { Link2, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { linkCustomerAction } from "../actions";

/** In "Is this the same customer?" while adding a customer from an enquiry: link the one who is already there. */
export function UseCustomerButton({ enquiryId, customerId }: { enquiryId: string; customerId: string }) {
  const t = useTranslations("enquiries");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      type="button"
      className="h-auto min-h-11 whitespace-normal"
      disabled={pending}
      aria-busy={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await linkCustomerAction({ enquiryId, customerId });
          if (result.status !== "success") {
            toast.error(result.message);
            return;
          }
          toast.success(result.message);
          router.replace(`/customers/${customerId}?tab=enquiries`);
        })
      }
    >
      {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Link2 aria-hidden />}
      {t("useThisCustomer")}
    </Button>
  );
}
