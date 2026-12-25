import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { NoAccess } from "@/components/shared/no-access";
import { PageHeader } from "@/components/shared/page-header";
import { CustomerForm } from "@/features/customers/components/customer-form";
import { customerDefaults, customerTags, getCustomer } from "@/features/customers/queries";
import { editScope } from "@/features/customers/scope";
import { formatAmount } from "@/lib/money";
import { can } from "@/lib/permissions";
import { getAppContext } from "@/server/auth/current-user";

export default async function EditCustomerPage({ params }: PageProps<"/customers/[id]/edit">) {
  const { user, db } = await getAppContext();
  const scope = editScope(user.role);
  if (!scope) return <NoAccess />;
  const { id } = await params;
  const t = await getTranslations();

  const [customer, defaults, tags] = await Promise.all([
    getCustomer(db, id),
    customerDefaults(db, user.companyId),
    customerTags(db),
  ]);
  if (!customer) notFound();
  if (customer.deletedAt) redirect(`/customers/${customer.id}`); // restore first

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title={
          scope === "credit"
            ? t("customers.editCreditTitle", { name: customer.name })
            : t("customers.editTitle", { name: customer.name })
        }
        back={{ href: `/customers/${customer.id}`, label: customer.name }}
      />
      <CustomerForm
        id={customer.id}
        scope={scope}
        tagSuggestions={tags.map((tag) => tag.name)}
        defaultCreditDays={defaults.creditDays}
        canRestore={can(user.role, "customers.delete")}
        saved={{
          name: customer.name,
          phone: customer.phone ?? "",
          contactPerson: customer.contactPerson ?? "",
          whatsappPhone: customer.whatsappPhone ?? "",
          email: customer.email ?? "",
          gstin: customer.gstin ?? "",
          address: customer.address ?? "",
          city: customer.city ?? "",
          pincode: customer.pincode ?? "",
          stateCode: customer.stateCode ?? defaults.stateCode,
          creditLimit: customer.creditLimit ? formatAmount(customer.creditLimit) : "",
          creditDays: customer.creditDays === null ? "" : String(customer.creditDays),
          tags: customer.tags.map((tag) => tag.name).join(", "),
          notes: customer.notes ?? "",
        }}
      />
    </div>
  );
}
