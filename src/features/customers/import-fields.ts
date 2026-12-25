import type { ImportField } from "@/features/imports/match-columns";

/** The columns of the import template, in order. Labels are in messages: `imports.CUSTOMERS.columns.<key>`. */
export const IMPORT_FIELD_KEYS = [
  "name",
  "contactPerson",
  "phone",
  "whatsappPhone",
  "email",
  "gstin",
  "address",
  "city",
  "pincode",
  "state",
  "creditLimit",
  "creditDays",
  "tags",
  "notes",
  "oldDue",
  "oldDueDate",
  "oldDueBill",
] as const;
export type ImportFieldKey = (typeof IMPORT_FIELD_KEYS)[number];

/**
 * Headings that mean each field, best first: our own template (English and Tamil), then what
 * Tally, Busy, Vyapar and home-made lists use. Capitals, dots and spaces don't matter.
 */
const HEADINGS: Record<ImportFieldKey, readonly string[]> = {
  name: [
    "Business name", "நிறுவனப் பெயர்", "Customer name", "Party name", "Ledger name", "Name of ledger",
    "Account name", "Company name", "Firm name", "Shop name", "Buyer name", "Client name", "Trade name",
    "Name", "Customer", "Party", "Ledger", "Particulars", "Company", "Firm", "Buyer",
    "வாடிக்கையாளர் பெயர்", "வாடிக்கையாளர்", "கடை பெயர்", "பெயர்",
  ],
  contactPerson: [
    "Contact person", "தொடர்பு நபர்", "Contact person name", "Contact name", "Person name", "Owner name",
    "Proprietor", "Proprietor name", "Owner", "Attention", "Kind attn", "உரிமையாளர்", "உரிமையாளர் பெயர்",
  ],
  phone: [
    "Mobile", "மொபைல்", "Mobile number", "Mobile no", "Mobile nos", "Mobile phone", "Cell", "Cell no", "Cell number",
    "மொபைல் எண்", "கைபேசி எண்", "கைபேசி", "Contact number", "Contact no", "Contact mobile", "Phone number",
    "Phone no", "Phone nos", "Phone", "Ph no", "Telephone", "Telephone no", "Tel no", "Contact",
    "தொலைபேசி எண்", "தொலைபேசி", "போன் நம்பர்", "போன்", "தொடர்பு எண்",
  ],
  whatsappPhone: ["WhatsApp", "WhatsApp number", "WhatsApp no", "WhatsApp mobile", "வாட்ஸ்அப்", "வாட்ஸ்அப் எண்"],
  email: ["Email", "E-mail", "Email id", "E-mail id", "Email address", "Mail id", "Mail", "மின்னஞ்சல்"],
  gstin: [
    "GSTIN", "GSTIN/UIN", "GST number", "GST no", "GSTIN no", "GSTIN number", "GST registration no", "GST",
    "Party GSTIN", "Tax number", "GST எண்", "ஜிஎஸ்டி எண்",
  ],
  address: [
    "Address", "முகவரி", "Billing address", "Full address", "Postal address", "Mailing address", "Address 1",
    "Address line 1", "Address1", "Street",
  ],
  city: ["City / area", "ஊர் / பகுதி", "City", "Town", "Area", "Place", "City name", "District", "Location", "ஊர்", "நகரம்", "பகுதி"],
  pincode: ["PIN code", "PIN", "Pin no", "Postal code", "Zip code", "Zip", "பின்கோடு", "அஞ்சல் குறியீடு"],
  state: ["State", "மாநிலம்", "State name", "State code", "Place of supply"],
  creditLimit: ["Credit limit", "Credit வரம்பு", "Credit limit amount", "Limit", "கடன் வரம்பு"],
  creditDays: [
    "Credit days", "Credit நாட்கள்", "Credit period", "Default credit period", "Payment terms", "Due days",
    "கடன் நாட்கள்",
  ],
  // Not "Group" or "Under": in a Tally list those say "Sundry Debtors" on every row.
  tags: ["Tags", "Tag", "Category", "Customer type", "Customer category", "வகை"],
  notes: ["Notes", "குறிப்பு", "Note", "Remarks", "Remark", "Narration", "Comments", "Description", "குறிப்புகள்"],
  // Bills from before the app (plans/08-invoices.md, default 26).
  oldDue: [
    "Old due", "பழைய பாக்கி", "Old dues", "Old due amount", "Opening balance", "Outstanding", "Outstanding amount", "Balance due",
    "Pending amount", "Due amount", "Amount due", "Receivable", "Closing balance", "Balance", "பாக்கி", "பாக்கி தொகை",
  ],
  oldDueDate: ["Old bill date", "பழைய bill தேதி", "Old due date", "Bill date", "Invoice date", "Outstanding since", "பில் தேதி"],
  oldDueBill: ["Old bill no", "பழைய bill எண்", "Old bill number", "Bill no", "Bill number", "Invoice no", "Invoice number", "Ref no", "பில் எண்"],
};

export const CUSTOMER_IMPORT_FIELDS: readonly ImportField<ImportFieldKey>[] = IMPORT_FIELD_KEYS.map((key) => ({
  key,
  headings: HEADINGS[key],
  required: key === "name",
}));

/** Sample values for the "How to fill" sheet of the template (made up; the GSTIN passes its check). */
export const IMPORT_EXAMPLES: Record<ImportFieldKey, string> = {
  name: "Kumaran Textiles",
  contactPerson: "R. Kumaran",
  phone: "9843122345",
  whatsappPhone: "9843122346",
  email: "kumaran@example.com",
  gstin: "33AACCT1357Q1Z1",
  address: "12, Kumaran Road",
  city: "Tiruppur",
  pincode: "641601",
  state: "Tamil Nadu",
  creditLimit: "200000",
  creditDays: "30",
  tags: "Wholesale, Export",
  notes: "Pays by cheque",
  oldDue: "45000",
  oldDueDate: "15-02-2026",
  oldDueBill: "512",
};
