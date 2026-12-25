import { contactOf } from "@/features/enquiries/contact";

// A follow-up is about one customer, one enquiry (plans/05-follow-ups.md, default 4) or one quotation.
// An enquiry's follow-up doesn't store the customer: it is read through the enquiry, so nothing has to
// be kept in step when the enquiry gets a customer later. A quotation's is stored with its customer.

export type SubjectKind = "customer" | "enquiry" | "quotation";
export type SubjectRef = { kind: SubjectKind; id: string };

/** The value of the form's `subject` field: "customer:<id>", "enquiry:<id>" or "quotation:<id>". */
export function subjectValue({ kind, id }: SubjectRef): string {
  return `${kind}:${id}`;
}

export function parseSubject(value: string): SubjectRef | null {
  const match = /^(customer|enquiry|quotation):([\w-]{1,64})$/.exec(value);
  return match ? { kind: match[1] as SubjectKind, id: match[2] } : null;
}

type Numbers = { phone: string | null; whatsappPhone: string | null };
type Customer = Numbers & { id: string; name: string; city: string | null; deletedAt: Date | null };
type Enquiry = {
  id: string;
  name: string;
  phone: string | null;
  requirement: string | null;
  deletedAt: Date | null;
  customer: Customer | null;
};

/** The columns of a follow-up that say what it is about. */
export type SubjectLinks = { customerId: string | null; enquiryId: string | null; quotationId: string | null };
const NOTHING: SubjectLinks = { customerId: null, enquiryId: null, quotationId: null };

export type Subject = SubjectRef & {
  /** The customer of a quotation. */
  name: string;
  /** Where it is stored. */
  links: SubjectLinks;
  /** Of a quotation. */
  number: string | null;
  contact: Numbers;
  /** The city of the customer, also when it is read through an enquiry. */
  city: string | null;
  /** What an enquiry asked for. */
  requirement: string | null;
  /** The customer or enquiry was deleted: its follow-ups are out of every list until it is restored. */
  deleted: boolean;
};

/** Who a follow-up is about. Null can't happen for rows made by the app; the lists skip such a row. */
export function subjectOf(followUp: {
  customer: Customer | null;
  enquiry: Enquiry | null;
  quotation: { id: string; number: string } | null;
}): Subject | null {
  const { customer, enquiry, quotation } = followUp;
  if (enquiry) {
    return {
      kind: "enquiry",
      id: enquiry.id,
      name: enquiry.name,
      links: { ...NOTHING, enquiryId: enquiry.id },
      number: null,
      contact: contactOf(enquiry),
      city: enquiry.customer?.city ?? null,
      requirement: enquiry.requirement,
      deleted: enquiry.deletedAt !== null,
    };
  }
  if (!customer) return null;
  return {
    ...(quotation ? { kind: "quotation", id: quotation.id } : { kind: "customer", id: customer.id }),
    name: customer.name,
    links: { ...NOTHING, customerId: customer.id, quotationId: quotation?.id ?? null },
    number: quotation?.number ?? null,
    contact: { phone: customer.phone, whatsappPhone: customer.whatsappPhone },
    city: customer.city,
    requirement: null,
    deleted: customer.deletedAt !== null,
  };
}

/** The Follow-ups tab on the page of that customer, enquiry or quotation. */
export function subjectHref({ kind, id }: SubjectRef): string {
  return { customer: `/customers/${id}?tab=followUps`, enquiry: `/enquiries/${id}`, quotation: `/quotes/${id}` }[kind];
}
