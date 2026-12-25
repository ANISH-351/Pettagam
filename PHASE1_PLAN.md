# Pettagam: Phase 1 Plan

> Status: **approved 16-12-2026** with the default answers to the 4 questions in §3. Step 1 (Setup + Foundations + Auth) is built; see `PROGRESS.md`.
> Changes made while building step 1 are marked *(updated)*.
> Written 15-12-2026 against `PROJECT_SPEC.md`. Library versions were checked on npm the same day.

Contents
1. [Versions](#1-versions-checked-15-12-2026)
2. [Technical decisions](#2-technical-decisions)
3. [Business rules: my defaults, and 4 questions](#3-business-rules-my-defaults-and-4-questions)
4. [Folder structure](#4-folder-structure)
5. [Prisma schema: all Phase 1 tables](#5-prisma-schema-all-phase-1-tables)
6. [Screens](#6-screens)
7. [Roles and permissions](#7-roles-and-permissions)
8. [Build order](#8-build-order)
9. [Risks and things to know](#9-risks-and-things-to-know)

---

## 1. Versions (checked 15-12-2026)

| Package | Version | Note |
|---|---|---|
| Node.js | 26.15 (already installed) | meets every minimum: Prisma 7.10 (≥ 20.19), Puppeteer (≥ 22.12), iron-session 9 (≥ 22.13) |
| MariaDB | 10.11.14 (already installed, running) | server default charset is utf8mb4, which Tamil text needs |
| next / react | 16.5.x / 19.3.x | App Router, Turbopack, `proxy.ts` (Next 16 renamed `middleware.ts`), `next lint` removed so lint runs plain `eslint` |
| typescript | **5.9.x** *(updated)* | what `create-next-app` 16.5 installs (`^5`). 6.0 changes several compiler defaults, so moving to it is a separate step; 7.0 is out of reach anyway, because `eslint-config-next` 16.5 supports TypeScript below 6.1 only |
| tailwindcss | 4.3.x | CSS-first config (no `tailwind.config.js`) |
| shadcn (CLI) | 4.x | components are copied into `src/components/ui`. *(updated)* The current default style (`base-nova`) is built on **Base UI** instead of Radix, so components take a `render` prop where older examples use `asChild` |
| prisma, @prisma/client, @prisma/adapter-mariadb | **7.10.1, pinned** | npm's `latest` tag currently points to **8.0.0-rc.43** (a release candidate), so a plain `npm i prisma` would install an RC |
| mariadb (driver) | 3.5.4 | comes with the Prisma MariaDB adapter, so it isn't installed separately |
| next-intl | 4.17.x | |
| zod | 4.6.x | |
| iron-session | 9.1.x | v9 is ESM-only and needs Node 22.13 or newer |
| bcryptjs | 3.0.x | pure-JS bcrypt, so there's no native build step on the server |
| puppeteer-core | 26.3.x | changed in step 6: uses the Chrome installed on the computer, instead of `puppeteer` downloading its own |
| xlsx (SheetJS) | **0.20.3 from cdn.sheetjs.com** | the `xlsx` package on npm is stuck at 0.18.5 (abandoned there, with known security advisories); SheetJS now publishes only on its own CDN |
| recharts | 3.11.x | dashboard only, lazy-loaded |
| lucide-react, sonner | latest | icons, toasts |
| decimal.js | 10.6.x | money maths (the same library Prisma uses for Decimal) |
| qrcode | 1.5.x | UPI QR code on public pages |
| vitest, tsx | latest | unit tests, scripts. *(updated)* No `dotenv`: Node's built-in `process.loadEnvFile()` reads `.env` for Prisma's config and the scripts |

**Prisma 7 changes we must follow** (from the current Prisma docs):
- generator `prisma-client` with a required `output`; we import from `src/generated/prisma/client`
- the DB URL moves out of `schema.prisma` into `prisma.config.ts`, which has to load `.env` itself (Prisma 7 doesn't). *(updated)* It uses Node's `process.loadEnvFile()`
- `PrismaClient` needs the driver adapter: `new PrismaClient({ adapter: new PrismaMariaDb({...}) })`
- `migrate dev` no longer runs `generate` or the seed for us, so our npm scripts chain them explicitly
- no `$use` middleware; client extensions replace it, and we use one for company scoping

## 2. Technical decisions

### Auth: iron-session (the simpler choice)
- **iron-session** keeps a small encrypted, signed, httpOnly cookie. We write login and logout ourselves (about 100 lines, all visible). It's the library the official Next.js authentication guide shows.
- **Auth.js** is built around OAuth providers. Its credentials mode deliberately does less (JWT sessions only, no built-in way to log a user out from the server) and needs more configuration. That's more machinery than we'd use.
- On every request we re-read the user row (one indexed query): if the owner deactivates a staff member or resets their password (`sessionVersion` goes up), that person is logged out at once.
- Passwords: bcrypt (via `bcryptjs`), minimum 8 characters. Staff get a temporary password from the owner and must change it at first login.
- Rate limit: after 5 failed tries for one login, or 20 from one IP, logins pause for 15 minutes. The attempts are stored in the DB, so this still works if PM2 runs several processes.
- Sessions last 30 days, so staff on phones don't have to log in daily.

### Multi-company safety
- Every business table has `companyId`, line-item tables included. Codes that must be unique (quotation numbers and so on) are unique per company.
- Server code never uses the raw Prisma client. It uses `getDb()`, which returns a **company-scoped client** (a Prisma client extension) that adds `companyId` to every filter and every create automatically, so forgetting it is not possible.

### Permissions
- One permission map in code (`role → allowed actions`). Every server action and page calls `requirePermission('invoice.create')` and similar. The UI hides buttons with the same map, but the server check is what enforces it.

### Money, GST, dates
- Money is `Decimal(14,2)` in the DB, quantities `Decimal(12,3)`, GST rate `Decimal(5,2)`.
- One pure function, `calculateDocument()` in `src/lib/gst.ts` (decimal.js), produces line and total figures. The form uses it for live totals and the server runs it again before saving. The server never trusts totals sent by the browser.
- GST: place of supply = customer state (first 2 digits of the GSTIN, else the state field, else the company's own state). Same as company state → CGST + SGST, half each; otherwise → IGST. Tax is calculated per line and rounded to the paisa. The grand total is rounded to the rupee with a "Round off" line (a setting). The invoice PDF carries an HSN-wise tax summary.
- All "today / this week / this month" logic uses **India time (Asia/Kolkata)**, even if the server clock is UTC. Business dates are stored as `DATE`. Financial year runs April–March; FY 2026-27 is written `2627`.
- Display: `₹1,23,456.00` via `Intl.NumberFormat('en-IN')`, dates as `DD-MM-YYYY`.
- **Unit tests (Vitest)** cover gst, money, dates/FY, phone, GSTIN checksum and numbering, the code where a silent bug costs real money.

### Language
- next-intl **without language in the URL** (`/customers`, not `/ta/customers`). The language comes from `user.language`, copied into a cookie. The toggle updates both and refreshes the page. The login page has the toggle too.
- Documents (PDF, WhatsApp text) pick their own language per document (default from settings), separate from the screen language.
- Fonts: Inter + Noto Sans Tamil via `next/font`, self-hosted, so nothing loads from Google at runtime.

### PDFs
- Each document has a print page (`/print/...`) built with the same React components and fonts as the app. Puppeteer opens that page and saves an A4 PDF. Chrome shapes Tamil text correctly.
- One shared Chrome instance, one job at a time. Finished PDFs are cached on disk (`storage/pdf/`) and rebuilt only when the document changes.
- The same print page gives the browser's own "Print" view for free.

### Public links + WhatsApp
- `/p/<token>`: the token is 32 random bytes. Links can be revoked, can expire, and count their views. The page shows a short summary, a **Download PDF** button and, for invoices and statements, a **Pay ₹X by UPI** button plus a QR code.
- WhatsApp doesn't turn `upi://` text into a tappable link, so `{upi_link}` in a message points to the pay section of this https page. The `upi://pay?...` button and QR live on the page.
- `sendWhatsApp({ to, template, language, vars, about })` is the only way screens send. In Phase 1 it fills the template, logs the send (activity log) and returns a `wa.me` link. The screen first shows an editable preview of the message, then opens WhatsApp. Moving to the official API later means changing only this function.

### Excel import (customers, items)
- SheetJS runs **on the server**, which keeps the heavy library off cheap phones.
- Steps: download template → upload → match columns (auto-matched by English or Tamil header names) → check (row-wise errors, duplicate phones; the error report can be downloaded as Excel) → import → **"Undo this import"** (removes what that batch created if nothing has used it yet). Wrong column mapping is the most common onboarding mistake, so undo matters.

### Files
- The company logo is stored **in the database** (a small separate table), so the one nightly `mysqldump` backs up everything. PDF cache and import temp files live in `storage/` and can be rebuilt (no backup needed).

### Forms and UI plumbing
- Plain `<form>` + Server Actions + `useActionState`, with zod schemas shared between the browser (instant hints) and the server (real validation). No form library.
- Native date inputs (fast native pickers on Android). `inputMode="numeric"` on phone and amount fields.
- Lists are server-rendered, 20 per page, with search, chips and page number kept in the URL. On phones a list shows as cards, on desktop as a table (`DataTable`).
- Brand colour: **deep blue**. Teal would sit too close to the green "Paid / Won" badges.

### Deletes and history
- Customers, items and enquiries are soft-deleted (hidden; history and old bills stay intact).
- **Invoices and receipts are never deleted.** They are cancelled with a reason, because GST needs unbroken invoice numbering. Draft quotes can be deleted.
- Every create, update, delete and status change writes an activity-log row **inside the same DB transaction** (who, when, field old → new).

---

### Cache Components *(updated)*
The project uses Next 16.5's **Cache Components** (`cacheComponents: true`) with Partial Prefetching. Every signed-in screen reads the session and the database first, so it can't be a prebuilt static page:
- the `(app)` and `(auth)` layouts export `instant = false` (they may wait for the server);
- every screen has a `loading.tsx` skeleton, which shows at once while the data loads;
- the login and change-password pages also export `instant = false`;
- business data is never cached (`use cache` is not used for it), so every screen shows current numbers.

## 3. Business rules: my defaults, and 4 questions

### Questions (I need your answer)

**Q1. GST rates.** The spec lists 0/5/12/18/28. Since 22-Sep-2025 ("GST 2.0") the 12% and 28% slabs are gone. Today: 0, 5, 18, and 40 (luxury/sin goods). Garments up to ₹2,500 a piece are 5% and above that 18%; cotton yarn and fabric are 5%.
→ *My default:* the rate dropdown offers **0, 5, 18, 40**. The rate is stored as a number, so any other rate can be added later if needed.

**Q2. Cheques.** The spec says "bounced cheque re-opens the invoice due", which means a cheque settles the bill **as soon as it's recorded**, even a post-dated one.
→ *My default:* follow the spec, but list un-cleared cheques separately as **"Cheques in hand ₹X"** on the Money screen and the dashboard. "Received this month" counts a cheque only **after it clears**. A bounce re-opens the bills and creates a "collect payment" follow-up for Accounts.
Alternative: the bill stays "due" until the cheque clears.

**Q3. Ageing buckets.** Count 0–30 / 31–60 / 61–90 / 90+ from the **invoice date** (bill age, Tally's default) or from the **due date** (days overdue)?
→ *My default:* **invoice date**, which matches the spec's "0–30" bucket. "Overdue" (red) is separate and means past the due date (invoice date + customer's credit days). The list is sorted by most days overdue.

**Q4. Short payments.** Buyers often pay ₹49,950 on a ₹50,000 bill (TDS deducted, or a small discount). Without a way to record that, such bills stay open forever.
→ *My default:* the payment form gets optional **"Less TDS"** and **"Less discount"** fields (under "More details"). They settle the bill but are **not** counted as money received. This is a small addition to the spec; say no if you don't want it.

### Defaults I'll use unless you say otherwise
1. **Order advance** is a real receipt (Cash/UPI/…, with a receipt number) linked to the order. When the invoice is made from that order, the advance adjusts against it automatically. Any other leftover advance adjusts against the customer's next invoice.
2. **Old dues (opening balance)** are entered as one or more **old bills** (bill no., date, amount), not one lump sum, so ageing, reminders and payment matching work for old dues too. The customer Excel import can also bring "old due amount + date" columns.
3. **Numbering:** `QT` / `SO` / `INV` / `RCT` + FY + 4 digits, e.g. `INV-2627-0001`. It restarts at 0001 every 1 April. The owner can set the next number (to continue from Tally mid-year). Prefixes are at most 5 characters, which keeps numbers inside GST's 16-character limit.
4. **Duplicate phone:** a warning ("This number belongs to *X*: open X / add anyway"), not a hard block. One owner often runs two firms (two GSTINs) on one mobile. In imports, matching rows are skipped by default, with an "update existing" option.
5. **Quotation flow:** a draft is edited in place. Once sent, an edit creates v2, v3…, and old versions keep their own PDF. A sent quote shows **Expired** automatically after its validity date. Sending it (WhatsApp, or "Mark as sent") creates follow-ups at +2 and +5 days (a setting) for the person who sent it. **Convert to order** marks the quote Won and its enquiry Won, and closes that quote's open follow-ups.
6. **Line items always come from the items master** ("+ New item" works inside the quote form), so "last rate given" always works. Each line has an optional description (colour, GSM, size split like `S-100 M-200 L-200`).
7. **Invoices** can be made from an order (full or partial: pick lines and quantities) **or directly** (customer + items) for small sales without an order.
8. **Invoices freeze the buyer's name, address and GSTIN** as they were on the invoice date. Later edits to the customer don't change old GST invoices.
9. **Supervisor doesn't see prices.** Orders show them items, quantities, dates and status only. (Many owners don't want production staff to see rates.)
10. **Sales sees a customer's total outstanding** (so they don't quote someone who owes ₹3 lakh for 90+ days) but not invoice or payment details.
11. **Staff see their own follow-ups**; the owner sees everyone's.
12. **"This week"** in due lists means the next 7 days, so on a Saturday you still see Monday's cheques.
13. **New client companies:** no public sign-up page. On the server, `npm run company:create` asks for the company name, owner name, mobile and a temporary password. The demo company comes from the seed.
14. **Demo safety:** the seed uses `DEMO_WHATSAPP_NUMBER` from `.env` (your own number) as every demo customer's WhatsApp number, so a demo never messages a stranger.

---

## 4. Folder structure

```
pettagam/
├── PROJECT_SPEC.md   PHASE1_PLAN.md   PROGRESS.md   CLAUDE.md   README.md
├── .env.example
├── prisma.config.ts               # Prisma 7: DB URL, migrations folder, seed command
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed/                      # npm run seed / seed:reset
│       ├── index.ts   reset.ts
│       └── data/                  # company, users, customers, items, documents …
├── messages/
│   ├── en.json
│   └── ta.json
├── public/                        # PWA icons, sw.js, offline page
├── scripts/
│   ├── backup-db.sh               # nightly dump, keeps 14 days
│   └── create-company.ts          # npm run company:create
├── storage/                       # git-ignored: PDF cache, import temp files
└── src/
    ├── proxy.ts                   # Next 16 "proxy": send logged-out users to /login (fast first check only)
    ├── app/
    │   ├── layout.tsx  globals.css  manifest.ts  not-found.tsx  error.tsx
    │   ├── (auth)/login/   (auth)/change-password/
    │   ├── (app)/                 # signed-in area: top bar, sidebar (desktop), bottom nav (mobile)
    │   │   ├── page.tsx           # Home dashboard
    │   │   ├── summary/           # Today's summary
    │   │   ├── customers/  enquiries/  items/
    │   │   ├── quotes/  follow-ups/
    │   │   ├── orders/
    │   │   ├── money/  invoices/  payments/  cheques/
    │   │   ├── settings/          # company, bank, documents, messages, users
    │   │   └── activity/
    │   ├── p/[token]/             # public pages (no login) + pdf/route.ts
    │   ├── print/[doc]/[id]/      # print pages that Puppeteer turns into PDFs (signed URL)
    │   └── api/                   # logo image, Excel template / error-report downloads
    ├── components/
    │   ├── ui/                    # shadcn/ui
    │   ├── layout/                # AppShell, TopBar, Sidebar, BottomNav, LanguageToggle, UserMenu
    │   └── shared/                # DataTable, StatusBadge, MoneyText, DateText, PhoneLink, WhatsAppButton,
    │                              # EmptyState, PageHeader, SearchBar, FilterChips, Pagination, ConfirmDialog,
    │                              # FormField, BottomSheet, CustomerPicker, ItemPicker, ListSkeleton
    ├── features/                  # one folder per module, each with:
    │   │                          #   actions.ts (server actions)  queries.ts  schemas.ts (zod)  components/
    │   ├── auth/  users/  settings/  activity/  imports/
    │   ├── customers/  items/  enquiries/  follow-ups/
    │   ├── quotations/  orders/  invoices/  payments/  cheques/
    │   ├── documents/             # line-item editor, totals box, print templates (shared by quote/order/invoice)
    │   └── dashboard/
    ├── server/                    # server-only building blocks
    │   ├── db.ts                  # PrismaClient + MariaDB adapter
    │   ├── tenant.ts              # getDb(): company-scoped client
    │   ├── auth/                  # session.ts, password.ts, rate-limit.ts
    │   ├── permissions.ts   activity-log.ts   numbering.ts
    │   ├── whatsapp/              # send.ts = sendWhatsApp(), templates.ts, providers/click-to-chat.ts
    │   ├── pdf/                   # browser.ts (shared Chrome), render.ts (cache)
    │   └── excel.ts
    ├── lib/                       # pure helpers, used on client and server, unit-tested
    │   ├── gst.ts  money.ts  dates.ts  phone.ts  gstin.ts  states.ts  upi.ts
    │   └── *.test.ts
    ├── i18n/request.ts
    └── generated/prisma/          # git-ignored, made by `prisma generate`
```

npm scripts: `dev`, `build`, `start`, `lint`, `typecheck`, `test`, `db:migrate` (migrate dev + generate), `db:deploy` (server), `db:studio`, `seed`, `seed:reset`, `company:create`, `backup`.

---

## 5. Prisma schema: all Phase 1 tables

25 tables. How they connect:

```
Enquiry ──(convert)──► Customer ◄── CustomerTag, CustomerItemRate ("last rate given")
   └──────────────► Quotation ──► QuotationVersion (v1, v2 …) ──► QuotationItem
                          │ convert
                          ▼
                        Order ──► OrderItem            Payment(orderId) = advance
                          │ full / partial
                          ▼
                       Invoice ──► InvoiceItem (→ OrderItem)
                          ▲
                PaymentAllocation   (which bills a receipt settles)
                          │
                       Payment ──(mode = cheque)──► Cheque
FollowUp   → customer | enquiry | quotation | invoice
PublicLink → quotation version | invoice | customer statement
```

Reading notes:
- **Relation fields are left out to keep this readable.** Every `…Id` column is a real foreign key with an index; the real file has the `@relation(...)` lines. The one exception is `ActivityLog.entityId`, which can point to any table.
- Enums are on one line here; the real file has one value per line.
- `id` is `String @id @default(cuid())` everywhere except `CompanyLogo`, whose key is `companyId`. Timestamps are `DateTime`. Business dates are `@db.Date`.

```prisma
generator client {
  provider = "prisma-client"            // Prisma 7 generator
  output   = "../src/generated/prisma"
}

datasource db {
  provider = "mysql"                    // MariaDB uses the mysql provider; the URL is in prisma.config.ts
}

// ─────────────────────────── Enums ───────────────────────────
enum Role            { OWNER SALES ACCOUNTS SUPERVISOR }
enum Language        { EN TA }
enum Unit            { PCS KGS MTR DOZ BAG ROL }   // GST unit codes for pcs, kg, mtr, dozen, bag, roll
enum DocType         { QUOTATION ORDER INVOICE RECEIPT }
enum EnquirySource   { WHATSAPP PHONE WALK_IN INDIAMART REFERENCE OTHER }
enum EnquiryStatus   { NEW QUOTED WON LOST }
enum LostReason      { PRICE_HIGH BOUGHT_ELSEWHERE NO_REPLY DELIVERY_TIME QUALITY OTHER }
enum QuotationStatus { DRAFT SENT WON LOST }       // "Expired" = SENT + validity passed, worked out on read (no cron)
enum FollowUpStatus  { OPEN DONE CANCELLED }
enum OrderStatus     { CONFIRMED IN_PROGRESS READY DISPATCHED COMPLETED CANCELLED }
enum InvoiceKind     { TAX_INVOICE OPENING_BALANCE }   // opening balance = an old bill from before the app
enum InvoiceStatus   { ISSUED CANCELLED }          // Unpaid / Part paid / Paid / Overdue come from balance + due date
enum TaxType         { INTRA_STATE INTER_STATE }   // CGST+SGST vs IGST
enum DiscountType    { PERCENT AMOUNT }
enum PaymentMode     { CASH UPI BANK_TRANSFER CHEQUE }
enum PaymentStatus   { CLEARED PENDING BOUNCED CANCELLED }   // PENDING = cheque not cleared yet
enum ChequeStatus    { RECEIVED DEPOSITED CLEARED BOUNCED }
enum PublicLinkType  { QUOTATION INVOICE STATEMENT }
enum TemplateKey     { QUOTATION_SEND INVOICE_SEND PAYMENT_REMINDER DAILY_SUMMARY }
enum ImportType      { CUSTOMERS ITEMS }

// ─────────────────── Company, users, security ───────────────────
model Company {
  id                String    @id @default(cuid())
  name              String
  address           String?   @db.Text
  city              String?
  pincode           String?   @db.VarChar(6)
  stateCode         String    @default("33") @db.Char(2)    // Tamil Nadu
  gstin             String?   @db.Char(15)
  phone             String?   @db.VarChar(13)               // +91XXXXXXXXXX
  email             String?
  // bank + UPI: printed on documents, used for UPI links and QR
  bankName          String?
  bankAccountName   String?
  bankAccountNumber String?   @db.VarChar(20)
  bankIfsc          String?   @db.Char(11)
  bankBranch        String?
  upiId             String?   @db.VarChar(100)
  upiPayeeName      String?
  // document settings
  quotationPrefix   String    @default("QT")  @db.VarChar(5)
  orderPrefix       String    @default("SO")  @db.VarChar(5)
  invoicePrefix     String    @default("INV") @db.VarChar(5)
  receiptPrefix     String    @default("RCT") @db.VarChar(5)
  defaultCreditDays Int       @default(30)
  quoteValidityDays Int       @default(15)
  followUpDays      String    @default("2,5") @db.VarChar(30)  // auto follow-ups after a quote is sent
  docLanguage       Language  @default(EN)                     // default PDF / message language
  roundOffTotals    Boolean   @default(true)
  quotationTerms    String?   @db.Text
  invoiceTerms      String?   @db.Text
  setupHiddenAt     DateTime?                                  // owner closed the first-login checklist
  createdAt         DateTime  @default(now())
  updatedAt         DateTime  @updatedAt
}

model CompanyLogo {                       // separate, so normal company reads never load the image
  companyId String   @id
  data      Bytes    @db.MediumBlob       // in the DB, so the nightly dump backs it up
  mimeType  String   @db.VarChar(30)
  updatedAt DateTime @updatedAt
}

model User {
  id                 String    @id @default(cuid())
  companyId          String
  name               String
  phone              String?   @unique @db.VarChar(13)   // log in with mobile …
  email              String?   @unique                   // … or email
  passwordHash       String
  role               Role
  language           Language  @default(EN)
  isActive           Boolean   @default(true)
  mustChangePassword Boolean   @default(true)            // temporary password from the owner
  sessionVersion     Int       @default(1)               // +1 = logged out everywhere
  lastLoginAt        DateTime?
  createdAt          DateTime  @default(now())
  updatedAt          DateTime  @updatedAt
  @@index([companyId])
}

model LoginAttempt {                      // rate limit. The only table without companyId (it happens before login)
  id         String   @id @default(cuid())
  identifier String                       // normalised phone / email
  ip         String?  @db.VarChar(45)
  success    Boolean
  createdAt  DateTime @default(now())
  @@index([identifier, createdAt])
  @@index([ip, createdAt])
}

model DocumentSequence {                  // number counters: one row per document type per financial year
  id            String  @id @default(cuid())
  companyId     String
  docType       DocType
  financialYear String  @db.Char(4)       // "2627" = Apr 2026 – Mar 2027
  nextNumber    Int     @default(1)       // owner can change it (e.g. continue from Tally)
  @@unique([companyId, docType, financialYear])
}

model ActivityLog {
  id          String   @id @default(cuid())
  companyId   String
  userId      String?
  entityType  String   @db.VarChar(30)    // "customer", "quotation", "payment" …
  entityId    String
  entityLabel String?                     // "QT-2627-0004" or a customer name, for the global list
  action      String   @db.VarChar(30)    // create | update | delete | status | whatsapp | pdf_link | login …
  changes     Json?                       // { field: [old, new] }
  meta        Json?                       // extra detail, e.g. WhatsApp: { to, template, text }
  createdAt   DateTime @default(now())
  @@index([companyId, createdAt])
  @@index([companyId, entityType, entityId])
}

// ─────────────────────── Customers & items ───────────────────────
model Customer {
  id            String    @id @default(cuid())
  companyId     String
  name          String                          // business name
  contactPerson String?
  phone         String?   @db.VarChar(13)       // +91XXXXXXXXXX
  whatsappPhone String?   @db.VarChar(13)       // only if different from phone
  email         String?
  gstin         String?   @db.Char(15)
  address       String?   @db.Text
  city          String?                         // area / city
  pincode       String?   @db.VarChar(6)
  stateCode     String?   @db.Char(2)           // filled from GSTIN; empty = same state as company
  creditLimit   Decimal?  @db.Decimal(14, 2)
  creditDays    Int?                            // empty = company default
  notes         String?   @db.Text
  importBatchId String?                         // for "undo this import"
  createdById   String?
  deletedAt     DateTime?
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt
  @@index([companyId, name])
  @@index([companyId, phone])                   // duplicate check; not unique on purpose (see §3 default 4)
  @@index([companyId, gstin])
}

model CustomerTag {
  id         String @id @default(cuid())
  companyId  String
  customerId String
  name       String @db.VarChar(40)
  @@unique([customerId, name])
  @@index([companyId, name])
}

model Item {
  id            String    @id @default(cuid())
  companyId     String
  name          String
  hsnCode       String?   @db.VarChar(8)        // HSN / SAC
  unit          Unit      @default(PCS)
  gstRate       Decimal   @db.Decimal(5, 2)
  defaultRate   Decimal?  @db.Decimal(14, 2)
  category      String?   @db.VarChar(60)
  description   String?   @db.Text
  importBatchId String?
  deletedAt     DateTime?
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt
  @@index([companyId, name])
}

model CustomerItemRate {                        // "Last rate given to this customer", one row per customer + item
  id            String        @id @default(cuid())
  companyId     String
  customerId    String
  itemId        String
  rate          Decimal       @db.Decimal(14, 2)
  discountType  DiscountType?
  discountValue Decimal?      @db.Decimal(14, 2)
  sourceType    String        @db.VarChar(20)   // "quotation" | "invoice"
  sourceNumber  String        @db.VarChar(20)
  sourceDate    DateTime      @db.Date
  updatedAt     DateTime      @updatedAt
  @@unique([customerId, itemId])
  @@index([companyId])
}

model ImportBatch {                             // one row per Excel import: counts and undo
  id          String     @id @default(cuid())
  companyId   String
  type        ImportType
  fileName    String
  totalRows   Int
  createdRows Int        @default(0)
  updatedRows Int        @default(0)
  skippedRows Int        @default(0)
  undoneAt    DateTime?
  createdById String?
  createdAt   DateTime   @default(now())
  @@index([companyId, createdAt])
}

// ─────────────────── Enquiries, follow-ups, quotations ───────────────────
model Enquiry {
  id           String        @id @default(cuid())
  companyId    String
  name         String
  phone        String?       @db.VarChar(13)
  requirement  String?       @db.Text           // "what they want"
  source       EnquirySource
  status       EnquiryStatus @default(NEW)
  lostReason   LostReason?
  lostNote     String?       @db.VarChar(500)
  customerId   String?                          // set when matched or converted
  assignedToId String?
  createdById  String?
  deletedAt    DateTime?
  createdAt    DateTime      @default(now())
  updatedAt    DateTime      @updatedAt
  @@index([companyId, status, createdAt])
  @@index([companyId, phone])
}

model FollowUp {
  id           String         @id @default(cuid())
  companyId    String
  customerId   String?                          // customer or enquiry is always set
  enquiryId    String?
  quotationId  String?
  invoiceId    String?                          // payment follow-ups (e.g. after a bounced cheque)
  note         String         @db.VarChar(500)
  dueDate      DateTime       @db.Date
  status       FollowUpStatus @default(OPEN)
  outcome      String?        @db.Text
  doneAt       DateTime?
  assignedToId String?
  createdById  String?
  isAuto       Boolean        @default(false)   // made by the app (quote sent, cheque bounced)
  createdAt    DateTime       @default(now())
  updatedAt    DateTime       @updatedAt
  @@index([companyId, status, dueDate])
  @@index([companyId, assignedToId, status, dueDate])
}

model Quotation {                               // one row per quote; the content lives in its versions
  id              String          @id @default(cuid())
  companyId       String
  number          String          @db.VarChar(20)    // QT-2627-0001
  customerId      String
  enquiryId       String?
  status          QuotationStatus @default(DRAFT)
  currentRevision Int             @default(1)
  quoteDate       DateTime        @db.Date           // ┐ copied from the current version
  validUntil      DateTime?       @db.Date           // │ so lists need no join
  grandTotal      Decimal         @db.Decimal(14, 2) // ┘
  sentAt          DateTime?
  closedAt        DateTime?                          // won / lost
  lostReason      LostReason?
  lostNote        String?         @db.VarChar(500)
  createdById     String?
  createdAt       DateTime        @default(now())
  updatedAt       DateTime        @updatedAt
  @@unique([companyId, number])
  @@index([companyId, status, quoteDate])
  @@index([companyId, customerId])
}

model QuotationVersion {                        // v1, v2, v3 … each keeps its own items, totals and PDF
  id            String    @id @default(cuid())
  companyId     String
  quotationId   String
  revision      Int
  quoteDate     DateTime  @db.Date
  validUntil    DateTime? @db.Date
  language      Language
  notes         String?   @db.Text
  terms         String?   @db.Text
  sentAt        DateTime?
  createdById   String?
  createdAt     DateTime  @default(now())
  // ── TOTALS BLOCK (identical on Order and Invoice) ──
  taxType       TaxType
  placeOfSupply String    @db.Char(2)           // state code
  subTotal      Decimal   @db.Decimal(14, 2)    // qty × rate, before discount
  discountTotal Decimal   @db.Decimal(14, 2)
  taxableTotal  Decimal   @db.Decimal(14, 2)
  cgstTotal     Decimal   @db.Decimal(14, 2)
  sgstTotal     Decimal   @db.Decimal(14, 2)
  igstTotal     Decimal   @db.Decimal(14, 2)
  roundOff      Decimal   @db.Decimal(6, 2)
  grandTotal    Decimal   @db.Decimal(14, 2)
  @@unique([quotationId, revision])
  @@index([companyId])
}

model QuotationItem {
  id             String        @id @default(cuid())
  companyId      String
  versionId      String
  // ── LINE BLOCK (identical on OrderItem and InvoiceItem) ──
  itemId         String
  sortOrder      Int
  name           String                        // copied, so old documents never change
  description    String?       @db.Text        // colour, GSM, size split …
  hsnCode        String?       @db.VarChar(8)
  unit           Unit
  qty            Decimal       @db.Decimal(12, 3)
  rate           Decimal       @db.Decimal(14, 2)
  discountType   DiscountType?
  discountValue  Decimal?      @db.Decimal(14, 2)
  discountAmount Decimal       @db.Decimal(14, 2)
  taxableAmount  Decimal       @db.Decimal(14, 2)
  gstRate        Decimal       @db.Decimal(5, 2)
  cgstAmount     Decimal       @db.Decimal(14, 2)
  sgstAmount     Decimal       @db.Decimal(14, 2)
  igstAmount     Decimal       @db.Decimal(14, 2)
  lineTotal      Decimal       @db.Decimal(14, 2)
  @@index([versionId])
  @@index([companyId, itemId])
}

// ─────────────────────────── Orders ───────────────────────────
model Order {
  id            String      @id @default(cuid())
  companyId     String
  number        String      @db.VarChar(20)     // SO-2627-0001
  customerId    String
  quotationId   String?     @unique
  orderDate     DateTime    @db.Date
  deliveryDate  DateTime?   @db.Date
  buyerPoNumber String?     @db.VarChar(40)     // buyer's own PO / reference
  status        OrderStatus @default(CONFIRMED)
  notes         String?     @db.Text
  cancelReason  String?     @db.VarChar(500)
  createdById   String?
  createdAt     DateTime    @default(now())
  updatedAt     DateTime    @updatedAt
  // + TOTALS BLOCK
  // "Advance received" = receipts with this orderId (see Payment)
  @@unique([companyId, number])
  @@index([companyId, status, deliveryDate])
  @@index([companyId, customerId])
}

model OrderItem {
  id          String  @id @default(cuid())
  companyId   String
  orderId     String
  // + LINE BLOCK
  invoicedQty Decimal @default(0) @db.Decimal(12, 3)   // for partial invoicing
  @@index([orderId])
  @@index([companyId, itemId])
}

// ───────────────────── Invoices, payments, cheques ─────────────────────
model Invoice {
  id              String        @id @default(cuid())
  companyId       String
  kind            InvoiceKind   @default(TAX_INVOICE)
  number          String        @db.VarChar(20)   // INV-2627-0001, or the old bill no. for an opening balance
  customerId      String
  orderId         String?
  invoiceDate     DateTime      @db.Date
  dueDate         DateTime      @db.Date          // invoice date + customer's credit days
  status          InvoiceStatus @default(ISSUED)
  language        Language
  // buyer details frozen on the invoice date (a GST invoice must not change later)
  billToName      String
  billToAddress   String?       @db.Text
  billToGstin     String?       @db.Char(15)
  billToStateCode String?       @db.Char(2)
  shipToAddress   String?       @db.Text
  notes           String?       @db.Text
  terms           String?       @db.Text
  amountPaid      Decimal       @default(0) @db.Decimal(14, 2)  // ┐ updated with every payment change,
  balanceDue      Decimal       @db.Decimal(14, 2)              // ┘ so lists and dashboard stay fast
  cancelledAt     DateTime?
  cancelReason    String?       @db.VarChar(500)
  createdById     String?
  createdAt       DateTime      @default(now())
  updatedAt       DateTime      @updatedAt
  // + TOTALS BLOCK (taxType / placeOfSupply empty for an opening balance)
  @@unique([companyId, kind, number])
  @@index([companyId, customerId, status])
  @@index([companyId, status, dueDate])
}

model InvoiceItem {
  id          String  @id @default(cuid())
  companyId   String
  invoiceId   String
  orderItemId String?                            // which order line this bills
  // + LINE BLOCK
  @@index([invoiceId])
  @@index([companyId, itemId])
}

model Payment {                                  // one receipt
  id             String        @id @default(cuid())
  companyId      String
  number         String        @db.VarChar(20)   // RCT-2627-0001
  customerId     String
  orderId        String?                         // advance against an order
  paymentDate    DateTime      @db.Date
  mode           PaymentMode
  amount         Decimal       @db.Decimal(14, 2)               // money actually received
  tdsAmount      Decimal       @default(0) @db.Decimal(14, 2)   // "Less TDS" (Q4), not money received
  discountAmount Decimal       @default(0) @db.Decimal(14, 2)   // "Less discount" (Q4), not money received
  unallocated    Decimal       @default(0) @db.Decimal(14, 2)   // advance left for future bills
  status         PaymentStatus @default(CLEARED)
  clearedOn      DateTime?     @db.Date          // = paymentDate, or the day the cheque cleared
  reference      String?       @db.VarChar(60)   // UPI / bank reference no.
  note           String?       @db.VarChar(500)
  cancelledAt    DateTime?
  cancelReason   String?       @db.VarChar(500)
  createdById    String?
  createdAt      DateTime      @default(now())
  updatedAt      DateTime      @updatedAt
  @@unique([companyId, number])
  @@index([companyId, customerId])
  @@index([companyId, status, clearedOn])
}

model PaymentAllocation {                        // which bills a receipt settles, and how much each
  id        String   @id @default(cuid())
  companyId String
  paymentId String
  invoiceId String
  amount    Decimal  @db.Decimal(14, 2)
  createdAt DateTime @default(now())
  @@unique([paymentId, invoiceId])
  @@index([companyId, invoiceId])
}

model Cheque {
  id           String       @id @default(cuid())
  companyId    String
  paymentId    String       @unique              // the receipt this cheque belongs to
  customerId   String
  chequeNumber String       @db.VarChar(10)
  bankName     String       @db.VarChar(100)
  chequeDate   DateTime     @db.Date             // date written on the cheque (future = PDC)
  amount       Decimal      @db.Decimal(14, 2)
  status       ChequeStatus @default(RECEIVED)
  depositedOn  DateTime?    @db.Date
  clearedOn    DateTime?    @db.Date
  bouncedOn    DateTime?    @db.Date
  bounceReason String?      @db.VarChar(200)
  createdAt    DateTime     @default(now())
  updatedAt    DateTime     @updatedAt
  @@index([companyId, status, chequeDate])
}

// ─────────────────────── Sharing & messages ───────────────────────
model PublicLink {                               // /p/<token>, no login needed
  id                 String         @id @default(cuid())
  companyId          String
  token              String         @unique @db.VarChar(64)   // 32 random bytes
  type               PublicLinkType
  quotationVersionId String?
  invoiceId          String?
  customerId         String?                     // STATEMENT = all dues of one customer
  language           Language
  expiresAt          DateTime?
  revokedAt          DateTime?
  viewCount          Int            @default(0)
  lastViewedAt       DateTime?
  createdById        String?
  createdAt          DateTime       @default(now())
  @@index([companyId, type])
}

model MessageTemplate {                          // editable WhatsApp texts, English + Tamil
  id        String      @id @default(cuid())
  companyId String
  key       TemplateKey
  language  Language
  body      String      @db.Text                 // {customer_name} {amount} {due_date} {link} {upi_link} …
  updatedAt DateTime    @updatedAt
  @@unique([companyId, key, language])
}
```

**Status badge colours** (always badge + text):

| | Green | Amber | Red | Grey |
|---|---|---|---|---|
| Enquiry | Won | New, Quoted | Lost | |
| Quote | Won | Sent | Lost | Draft, Expired |
| Follow-up | Done | Due today | Overdue | Upcoming |
| Order | Dispatched, Completed | Confirmed, In progress, Ready | Late (past delivery date) | Cancelled |
| Invoice | Paid | Unpaid, Part paid, Cheque pending | Overdue | Cancelled |
| Cheque | Cleared | Received, Deposited | Bounced | |

---

## 6. Screens

**Mobile bottom nav** (5 items, changes by role):
- Owner: Home · Customers · Quotes · Orders · Money (as in the spec)
- Sales: Home · Customers · Quotes · Follow-ups · Orders
- Accounts: Home · Customers · Money · Invoices · Cheques
- Supervisor: Home · Orders

Everything else (Enquiries, Items, Follow-ups, Payments, Today's summary, Settings, Activity log, change password, logout) is in the top-bar menu. On desktop all of it is in the collapsible sidebar. On mobile, Customers has two tabs (**Customers | Enquiries**) and Quotes has two tabs (**Quotes | Follow-ups**).

| Route | Screen | What's on it |
|---|---|---|
| `/login` | Login | mobile or email + password, language toggle |
| `/change-password` | Change password | forced at first login |
| `/` | **Home** | big cards: Money to receive, Overdue, Received this month, Open orders, Follow-ups today, Quotes pending (cards depend on role). Lists: top 5 overdue customers, today's follow-ups, orders due this week. First-login setup checklist. Small "received, last 6 months" chart (owner) |
| `/summary` | Today's summary | enquiries, quotes sent, orders, money received, money pending → **Send to my WhatsApp** |
| `/customers` | Customers | name, city, phone, outstanding (red if overdue), tags. Search, chips (All · With dues · Overdue · tags). Add · Import |
| `/customers/new`, `/customers/[id]/edit` | Customer form | name + phone up front; everything else under "More details". GSTIN fills in the state |
| `/customers/[id]` | Customer detail | total business, outstanding, last order date. **Call** · **WhatsApp** · New quote · Record payment · Add follow-up · Add old dues. Tabs: Quotations · Orders · Invoices · Payments · Follow-ups · History |
| `/customers/import` | Customer import | template → upload → match columns → check → import → undo |
| `/enquiries` (+ quick-add sheet) | Enquiries | name, what they want, source, status, age. Chips New · Quoted · Won · Lost |
| `/enquiries/[id]` | Enquiry detail | **Create quote** (makes or links the customer), Mark lost (reason), follow-ups |
| `/items`, `/items/new`, `/items/[id]/edit`, `/items/import` | Items | name, HSN, unit, GST %, rate, category; add, edit, import |
| `/quotes` | Quotes | number, customer, amount, status, date, version. Chips Draft · Sent · Won · Lost · Expired |
| `/quotes/new`, `/quotes/[id]/edit` | Quote form | customer, line items (one card per line on mobile) with **"Last rate: ₹X on 12-11-2026"**, discount, live GST totals sticky at the bottom, validity, notes, terms, PDF language |
| `/quotes/[id]` | Quote detail | version switcher v1/v2…, **Send on WhatsApp**, PDF, Revise, **Convert to order**, Won/Lost, its follow-ups |
| `/follow-ups` | Follow-ups | Today · Overdue · Upcoming · Done. Mark done → outcome + "next follow-up on" |
| `/orders` | Orders | number, customer, delivery date (red if late), amount, status. Chips Open · Due this week · Late · Completed |
| `/orders/new`, `/orders/[id]/edit` | Order form | from a quote (pre-filled) or direct; delivery date, buyer PO no. |
| `/orders/[id]` | Order detail | status steps (Confirmed → In progress → Ready → Dispatched → Completed), advance received + **Record advance**, invoices made, **Create invoice** |
| `/money` | **Money to receive** | total, overdue, cheques in hand; ageing bar 0–30 / 31–60 / 61–90 / 90+; customer-wise list sorted by most overdue, each row with **Remind on WhatsApp** and **Record payment** |
| `/invoices` | Invoices | number, customer, amount, balance, due date, status. Chips Unpaid · Overdue · Paid |
| `/invoices/new` | Invoice form | from an order (pick lines / qty, default = everything not yet billed) or direct |
| `/invoices/[id]` | Invoice detail | PDF, Send on WhatsApp, Record payment, payments received, Cancel (with reason) |
| `/customers/[id]/old-dues` | Old dues | add old bills (bill no., date, amount) |
| `/payments`, `/payments/new`, `/payments/[id]` | Payments | receipt list; form: customer, amount, mode, date, ref, cheque fields when mode = Cheque, Less TDS / discount; bills to settle (auto: oldest first, editable) |
| `/cheques` | Cheques | Due this week · In hand · Deposited · Bounced · Cleared; actions Deposited / Cleared / Bounced |
| `/settings` | Settings menu | Company · Bank & UPI · Numbers & terms · WhatsApp messages · Users · Activity log |
| `/settings/company`, `/bank`, `/documents`, `/messages` | Settings forms | per §3.4 of the spec; messages = templates in EN + TA with a live preview |
| `/settings/users` | Users | list, add staff (role + temporary password, with **Share login on WhatsApp**), change role, deactivate, reset password |
| `/activity` | Activity log | global, filter by person / type / date (owner) |
| `/p/[token]` | **Public page** (no login) | quote / invoice / statement summary, Download PDF, **Pay by UPI** + QR |
| `/print/[doc]/[id]` | Print page | used by Puppeteer for the PDF (signed, short-lived URL) |
| `not-found`, `error`, offline page | | friendly messages in both languages |

---

## 7. Roles and permissions

| | Owner | Sales | Accounts | Supervisor |
|---|---|---|---|---|
| Home cards | all | follow-ups, quotes, enquiries | money, cheques | orders due |
| Customers | add / edit / delete | add / edit | view, edit credit limit & days | view names |
| Items | add / edit / delete | add / edit | view | view |
| Enquiries | ✓ | ✓ | – | – |
| Quotations | ✓ | ✓ | view | – |
| Follow-ups | everyone's | own | own (payment calls) | – |
| Orders | ✓ | view, convert a won quote | view | create, edit, status (no prices) |
| Invoices, old dues | ✓, incl. cancel | – | create / edit (cancel = owner) | – |
| Payments, cheques, Money to receive, reminders | ✓ | customer's total outstanding only | ✓ | – |
| Settings, users, activity log, delete | ✓ | – | – | – |

All of this is enforced on the server. Hiding buttons is only for clarity.

---

## 8. Build order

Each step ends with: `npm run build`, `npm run lint` and `npm test` passing; English + Tamil text; seed data for the new module; PROGRESS.md updated; and a short "how to test it in the browser" list (spec §8). The names in the "Module" column are what you paste into your "Build the next module…" prompt.

| # | Module | What gets built | You'll be able to |
|---|---|---|---|
| 1 | **Setup + Foundations + Auth** | Next.js/TS/Tailwind/shadcn, Prisma 7 + MariaDB, next-intl, fonts, ESLint, Vitest, `.env.example`, `CLAUDE.md`, `PROGRESS.md`. Full schema + first migration. Company-scoped DB, permissions, activity log, numbering, gst/money/date/phone/GSTIN helpers with tests. App shell (top bar, sidebar, bottom nav, EN/தமிழ் toggle), shared components. Login, logout, change password, rate limit. **Company settings** (company, logo, bank & UPI, numbers & terms). **Users & roles**. Activity log screen. `company:create`. Small seed (demo company + one user per role) | log in as each role, switch language, edit settings, add a staff user, see the history |
| 2 | **Customers** | list, search, chips, form with duplicate-phone warning, detail page with tabs (they fill up as later modules land), Call/WhatsApp buttons, tags, **Excel import** (template, mapping, check, import, undo) | import a sample sheet, try a duplicate, undo an import |
| 3 | **Items** | list, form, GST rates, units, Excel import (same import engine) | add items, import from Excel |
| 4 | **Enquiries** | quick add, sources, statuses, lost reason, convert → customer | log an enquiry, convert it |
| 5 | **Follow-ups** | Today / Overdue / Upcoming / Done, assign, mark done + next date | plan and finish follow-ups |
| 6 | **Quotations** | line-item editor with live GST, last rate, revisions, **PDF engine (Puppeteer)**, **public links**, **`sendWhatsApp()` + message templates**, auto follow-ups, won / lost / expired, enquiry → quote | make a quote, open its PDF in English and Tamil, send it on WhatsApp, revise it |
| 7 | **Orders** | from a quote or direct, status steps, delivery dates, **record advance** (makes a receipt) | convert a quote, move the order through its steps |
| 8 | **Invoices** | from an order (full / partial) or direct, GST invoice PDF, WhatsApp, **old dues**, cancel | bill part of an order, send the invoice PDF |
| 9 | **Payments & Money to receive** | record payment and settle bills, TDS / discount, advances, ageing screen, **WhatsApp reminder with UPI link + QR**, customer statement link | record part payments, send a reminder, pay via the UPI page |
| 10 | **Cheques** | record, deposit, clear, bounce (re-opens dues + follow-up), due this week | walk a cheque through every status |
| 11 | **Dashboard** | role-based cards, lists, chart, **Today's summary → WhatsApp**, setup checklist | see the owner's day at a glance |
| 12 | **Demo seed, PWA, backups, README** | full "Sri Valli Knit Fashions" data (15 customers, 20 items, 12 quotes, 8 orders, 15 invoices, 4 cheques with one bounced, dues in every ageing bucket), `seed:reset`, installable PWA, `backup-db.sh` + cron steps, README (local setup, deploy with PM2 + Nginx + HTTPS) | run a full demo; install it on a phone |
| then | **UI polish pass** (your 4th prompt) | every screen checked at 360 px and desktop against spec §4 | |

Two small changes to the spec's order: **Follow-ups before Quotations** (quotes create follow-ups), and **Company settings inside step 1** (it is spec §3.4, part of Foundations).

---

## 9. Risks and things to know

1. **e-Invoicing.** Businesses above ₹5 crore turnover must get an IRN/QR from the government portal for B2B invoices. Phase 1 invoices don't do this. Such a client would keep their e-invoice tool, or we add it later.
2. **Puppeteer on the server** needs about 300 MB of RAM for Chrome, so plan for a server with at least 2 GB. On Ubuntu 24.04+ servers, AppArmor can block Chrome's sandbox. This machine doesn't restrict it; the README will cover the server fix.
3. **UPI pay links:** some UPI apps refuse payment links to *personal* UPI IDs. A business (merchant) UPI ID works best, and the QR code is the fallback.
4. **Version pins:** Prisma stays on 7.10.x until 8.0 is a final release, and TypeScript on 5.9.x *(updated)* until we move to 6.0 on purpose. Both are pinned in package.json so `npm install` can't drift.
5. **Tamil wording:** I'll write natural, spoken Tamil. Have a native speaker (you or a client) look over the main screens before the first demo.
6. **Not in Phase 1** (noted for later): credit notes / sales returns, email sending, size-wise quantity grid (S/M/L/XL) on orders, e-way bill, purchase side, stock. Size splits go in the line description for now.
