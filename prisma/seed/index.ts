// Demo data: one company (Sri Valli Knit Fashions, Tiruppur) and one login per role.
//
//   npm run seed          adds the demo company (does nothing if it is already there)
//   npm run seed:reset    deletes the demo company's data, then adds it again
//
// Only the demo company is ever touched: other companies' data is left alone. All days count from the day it is
// loaded. To try the Excel imports, use sample-customers.xlsx and sample-items.xlsx in prisma/seed/files/.

import { readFileSync } from "node:fs";
import { generateTempPassword, hashPassword } from "../../src/server/auth/password-core";
import { addDays, todayIST } from "../../src/lib/dates";
import { normalizeIndianMobile } from "../../src/lib/phone";
import { createPrismaClient, type RawPrismaClient } from "../../src/server/prisma-client";
import { at } from "./at";
import { DEMO_CUSTOMERS } from "./data/customers";
import { DEMO_ENQUIRIES } from "./data/enquiries";
import { DEMO_FOLLOW_UPS } from "./data/follow-ups";
import { DEMO_ITEMS } from "./data/items";
import { createDemoCheques } from "./cheques";
import { createDemoInvoices } from "./invoices";
import { createDemoPayments } from "./payments";
import { createDemoOlder } from "./older";
import { createDemoOrders } from "./orders";
import { createDemoQuotations } from "./quotations";

try {
  process.loadEnvFile();
} catch {
  // no .env file: use the environment as it is
}

const DEMO_COMPANY_ID = "demo-sri-valli-knit";
/** Everybody can read this one on GitHub, so a real server gets one of its own. */
const DEMO_PASSWORD = "demo1234";
const onServer = () => (process.env.APP_URL ?? "").startsWith("https://");

const DEMO_USERS = [
  { id: "demo-user-owner", name: "Senthil Kumar", phone: "+919000000001", role: "OWNER", language: "EN" },
  { id: "demo-user-sales", name: "Priya Rajan", phone: "+919000000002", role: "SALES", language: "TA" },
  { id: "demo-user-accounts", name: "Lakshmi Narayanan", phone: "+919000000003", role: "ACCOUNTS", language: "EN" },
  { id: "demo-user-supervisor", name: "Murugan Selvam", phone: "+919000000004", role: "SUPERVISOR", language: "TA" },
] as const;

async function deleteDemoCompany(db: RawPrismaClient) {
  const where = { companyId: DEMO_COMPANY_ID };
  await db.$transaction([
    // children before parents
    db.publicLink.deleteMany({ where }),
    db.paymentAllocation.deleteMany({ where }),
    db.cheque.deleteMany({ where }),
    db.followUp.deleteMany({ where }),
    db.invoiceItem.deleteMany({ where }),
    db.payment.deleteMany({ where }),
    db.invoice.deleteMany({ where }),
    db.orderItem.deleteMany({ where }),
    db.order.deleteMany({ where }),
    db.quotationItem.deleteMany({ where }),
    db.quotationVersion.deleteMany({ where }),
    db.quotation.deleteMany({ where }),
    db.enquiry.deleteMany({ where }),
    db.customerItemRate.deleteMany({ where }),
    db.customerTag.deleteMany({ where }),
    db.customer.deleteMany({ where }),
    db.item.deleteMany({ where }),
    db.importBatch.deleteMany({ where }),
    db.messageTemplate.deleteMany({ where }),
    db.activityLog.deleteMany({ where }),
    db.documentSequence.deleteMany({ where }),
    db.companyLogo.deleteMany({ where }),
    db.user.deleteMany({ where }),
    db.company.deleteMany({ where: { id: DEMO_COMPANY_ID } }),
    db.loginAttempt.deleteMany({ where: { identifier: { in: DEMO_USERS.map((user) => user.phone) } } }),
  ]);
}

async function createDemoCompany(db: RawPrismaClient, password: string) {
  const passwordHash = await hashPassword(password);
  const logo = new Uint8Array(readFileSync(new URL("./files/demo-logo.png", import.meta.url))); // made up, like the name
  const [owner] = DEMO_USERS;

  await db.$transaction(async (tx) => {
    await tx.company.create({
      data: {
        id: DEMO_COMPANY_ID,
        name: "Sri Valli Knit Fashions",
        address: "14, Kumaran Road, Near Old Bus Stand",
        city: "Tiruppur",
        pincode: "641601",
        stateCode: "33",
        gstin: "33AAKFS4821M1ZX", // made up, but passes the GSTIN checksum
        phone: "+919000000001",
        email: "accounts@srivalli.example",
        bankName: "Demo Bank",
        bankAccountName: "Sri Valli Knit Fashions",
        bankAccountNumber: "123456789012",
        bankIfsc: "DEMO0000001",
        bankBranch: "Tiruppur",
        upiId: "srivalli.knit@demo", // not a real UPI ID: demo payments go nowhere
        upiPayeeName: "Sri Valli Knit Fashions",
        quotationPrefix: "QT",
        orderPrefix: "SO",
        invoicePrefix: "INV",
        receiptPrefix: "RCT",
        defaultCreditDays: 30,
        quoteValidityDays: 15,
        followUpDays: "2,5",
        docLanguage: "EN",
        roundOffTotals: true,
        quotationTerms:
          "Prices are ex-factory, Tiruppur.\nGST extra as shown.\n50% advance with the order, balance before dispatch.\nDelivery 15–20 days from approval of the sample.",
        invoiceTerms:
          "Payment within the credit days shown above.\nGoods once sold will not be taken back.\nSubject to Tiruppur jurisdiction.",
      },
    });

    await tx.companyLogo.create({ data: { companyId: DEMO_COMPANY_ID, data: logo, mimeType: "image/png" } });

    for (const user of DEMO_USERS) {
      await tx.user.create({
        data: { ...user, companyId: DEMO_COMPANY_ID, passwordHash, mustChangePassword: false },
      });
    }

    await tx.activityLog.create({
      data: {
        companyId: DEMO_COMPANY_ID,
        userId: null,
        entityType: "company",
        entityId: DEMO_COMPANY_ID,
        entityLabel: "Sri Valli Knit Fashions",
        action: "create",
      },
    });
    for (const user of DEMO_USERS.slice(1)) {
      await tx.activityLog.create({
        data: {
          companyId: DEMO_COMPANY_ID,
          userId: owner.id,
          entityType: "user",
          entityId: user.id,
          entityLabel: user.name,
          action: "create",
          meta: { role: user.role },
        },
      });
    }
  });
}

/** The number demo WhatsApp messages go to: your own (DEMO_WHATSAPP_NUMBER in .env), or none. */
function demoWhatsappNumber(): string | null {
  const typed = process.env.DEMO_WHATSAPP_NUMBER?.trim();
  if (!typed) return null;
  const number = normalizeIndianMobile(typed);
  if (!number) console.warn("DEMO_WHATSAPP_NUMBER in .env is not a 10-digit Indian mobile number: left out.");
  return number;
}

async function createDemoCustomers(db: RawPrismaClient) {
  const whatsappPhone = demoWhatsappNumber();
  const customers = DEMO_CUSTOMERS.map(({ tags, addedBy, daysAgo, ...customer }, i) => ({
    row: {
      ...customer,
      id: `demo-customer-${String(i + 1).padStart(2, "0")}`,
      companyId: DEMO_COMPANY_ID,
      whatsappPhone,
      createdById: addedBy,
      createdAt: new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000),
    },
    tags,
  }));

  await db.$transaction([
    db.customer.createMany({ data: customers.map(({ row }) => row) }),
    db.customerTag.createMany({
      data: customers.flatMap(({ row, tags }) =>
        tags.map((name) => ({ companyId: DEMO_COMPANY_ID, customerId: row.id, name })),
      ),
    }),
    db.activityLog.createMany({
      data: customers.map(({ row }) => ({
        companyId: DEMO_COMPANY_ID,
        userId: row.createdById,
        entityType: "customer",
        entityId: row.id,
        entityLabel: row.name,
        action: "create",
        createdAt: row.createdAt,
      })),
    }),
  ]);
  return { count: customers.length, whatsapp: whatsappPhone !== null };
}

const daysBefore = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);

async function createDemoItems(db: RawPrismaClient): Promise<number> {
  const items = DEMO_ITEMS.map(({ addedBy, daysAgo, oldRate, ...item }, i) => ({
    row: { ...item, id: `demo-item-${String(i + 1).padStart(2, "0")}`, companyId: DEMO_COMPANY_ID, createdAt: daysBefore(daysAgo) },
    addedBy,
    oldRate,
  }));
  const entry = { companyId: DEMO_COMPANY_ID, entityType: "item" };

  await db.$transaction([
    db.item.createMany({ data: items.map(({ row }) => row) }),
    db.activityLog.createMany({
      data: items.flatMap(({ row, addedBy, oldRate }) => [
        { ...entry, userId: addedBy, entityId: row.id, entityLabel: row.name, action: "create", createdAt: row.createdAt },
        ...(oldRate
          ? [
              {
                ...entry,
                userId: DEMO_USERS[0].id,
                entityId: row.id,
                entityLabel: row.name,
                action: "update",
                changes: { defaultRate: [oldRate.rate, row.defaultRate ?? null] },
                createdAt: daysBefore(oldRate.daysAgo),
              },
            ]
          : []),
      ]),
    }),
  ]);
  return items.length;
}

async function createDemoEnquiries(db: RawPrismaClient): Promise<number> {
  const ownNumber = demoWhatsappNumber();
  const customers = await db.customer.findMany({
    where: { companyId: DEMO_COMPANY_ID },
    select: { id: true, name: true, phone: true },
  });
  const rows = DEMO_ENQUIRIES.map((enquiry, i) => {
    const customer = enquiry.customer ? customers.find((row) => row.name === enquiry.customer) : undefined;
    if (enquiry.customer && !customer) throw new Error(`No demo customer called ${enquiry.customer}.`);
    const last = enquiry.then?.at(-1);
    const number = String(i + 1).padStart(2, "0");
    return {
      enquiry,
      customer,
      row: {
        id: `demo-enquiry-${number}`,
        companyId: DEMO_COMPANY_ID,
        name: enquiry.name,
        phone: enquiry.noPhone ? null : (customer?.phone ?? ownNumber ?? `+9190000020${number}`),
        requirement: enquiry.requirement ?? null,
        source: enquiry.source,
        status: last?.status ?? "NEW",
        lostReason: last?.lostReason ?? null,
        lostNote: last?.lostNote ?? null,
        customerId: customer?.id ?? null,
        assignedToId: enquiry.by,
        createdById: enquiry.by,
        createdAt: at(enquiry.daysAgo),
      },
    };
  });

  await db.$transaction([
    db.enquiry.createMany({ data: rows.map(({ row }) => row) }),
    db.activityLog.createMany({
      data: rows.flatMap(({ enquiry, customer, row }) => {
        const entry = {
          companyId: DEMO_COMPANY_ID,
          userId: enquiry.by,
          entityType: "enquiry",
          entityId: row.id,
          entityLabel: row.name,
        };
        return [
          {
            ...entry,
            action: "create",
            changes: customer ? { customer: [null, customer.name] } : undefined,
            createdAt: row.createdAt,
          },
          ...(enquiry.then ?? []).map((step, i) => ({
            ...entry,
            action: "status",
            changes: {
              status: [enquiry.then?.[i - 1]?.status ?? "NEW", step.status],
              ...(step.lostReason ? { lostReason: [null, step.lostReason] } : {}),
              ...(step.lostNote ? { lostNote: [null, step.lostNote] } : {}),
            },
            createdAt: at(step.daysAgo, i + 1),
          })),
        ];
      }),
    }),
  ]);
  return rows.length;
}

async function createDemoFollowUps(db: RawPrismaClient): Promise<number> {
  const where = { companyId: DEMO_COMPANY_ID };
  const select = { id: true, name: true };
  const [customers, enquiries] = await Promise.all([
    db.customer.findMany({ where, select }),
    db.enquiry.findMany({ where, select }),
  ]);
  const idOf = (rows: { id: string; name: string }[], name: string) => {
    const row = rows.find((known) => known.name === name);
    if (!row) throw new Error(`No demo customer or enquiry called ${name}.`);
    return row.id;
  };
  const today = todayIST();

  const rows = DEMO_FOLLOW_UPS.map((followUp, i) => {
    const { about, done } = followUp;
    return {
      followUp,
      name: "enquiry" in about ? about.enquiry : about.customer,
      row: {
        id: `demo-follow-up-${String(i + 1).padStart(2, "0")}`,
        companyId: DEMO_COMPANY_ID,
        enquiryId: "enquiry" in about ? idOf(enquiries, about.enquiry) : null,
        customerId: "customer" in about ? idOf(customers, about.customer) : null,
        note: followUp.note,
        dueDate: addDays(today, followUp.dueIn),
        status: done ? ("DONE" as const) : ("OPEN" as const),
        outcome: done?.outcome ?? null,
        doneAt: done ? at(done.daysAgo, 4) : null,
        assignedToId: followUp.by,
        createdById: followUp.by,
        createdAt: at(followUp.notedDaysAgo, 4), // a little after the enquiry or customer itself
      },
    };
  });

  await db.$transaction([
    db.followUp.createMany({ data: rows.map(({ row }) => row) }),
    db.activityLog.createMany({
      data: rows.flatMap(({ followUp, name, row }) => {
        const entry = {
          companyId: DEMO_COMPANY_ID,
          userId: followUp.by,
          entityType: "followUp",
          entityId: row.id,
          entityLabel: name,
        };
        return [
          { ...entry, action: "create", createdAt: row.createdAt },
          ...(row.doneAt
            ? [
                {
                  ...entry,
                  action: "status",
                  changes: { status: ["OPEN", "DONE"], outcome: [null, row.outcome] },
                  createdAt: row.doneAt,
                },
              ]
            : []),
        ];
      }),
    }),
  ]);
  return rows.length;
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const reset = args.has("--reset");
  if (reset && process.env.NODE_ENV === "production" && !args.has("--force")) {
    console.error("Refusing to reset demo data with NODE_ENV=production. Add --force if you are sure.");
    process.exitCode = 1;
    return;
  }

  const db = createPrismaClient();
  try {
    const exists = await db.company.findUnique({ where: { id: DEMO_COMPANY_ID }, select: { id: true } });
    if (exists && !reset) {
      console.log("The demo company is already there. Run `npm run seed:reset` to start it again.");
      return;
    }
    if (exists) {
      await deleteDemoCompany(db);
      console.log("Deleted the old demo data.");
    }
    const password = onServer() ? generateTempPassword() : DEMO_PASSWORD;
    await createDemoCompany(db, password);
    const customers = await createDemoCustomers(db);
    const items = await createDemoItems(db);
    const enquiries = await createDemoEnquiries(db);
    const followUps = await createDemoFollowUps(db);
    const quotations = await createDemoQuotations(db, DEMO_COMPANY_ID);
    const older = await createDemoOlder(db, DEMO_COMPANY_ID);
    const orders = await createDemoOrders(db, DEMO_COMPANY_ID);
    const invoices = await createDemoInvoices(db, DEMO_COMPANY_ID);
    const payments = await createDemoPayments(db, DEMO_COMPANY_ID);
    const cheques = await createDemoCheques(db, DEMO_COMPANY_ID);

    console.log("\nDemo company: Sri Valli Knit Fashions (Tiruppur)");
    console.log(`Password for every demo login: ${password}`);
    console.log(onServer() ? "It is shown only this once: note it down.\n" : "");
    for (const user of DEMO_USERS) {
      console.log(`  ${user.role.padEnd(10)} ${user.name.padEnd(18)} mobile ${user.phone.slice(3)}`);
    }
    console.log(`\n${customers.count} demo customers, ${items} demo items, ${enquiries} demo enquiries, ${followUps} demo follow-ups, ${quotations} demo quotations, ${orders} demo orders, ${invoices + older} demo bills, ${payments + older} demo payments, ${cheques} demo cheques.`);
    if (!customers.whatsapp) {
      console.log("Their WhatsApp button uses made-up numbers: put your own in DEMO_WHATSAPP_NUMBER (.env) before a demo.");
    }
    console.log("");
  } finally {
    await db.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
