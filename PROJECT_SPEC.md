# Pettagam — Business CRM for Small Units (Project Spec)

> Working name: **Pettagam** (பெட்டகம் = safe box — everything about the business kept safe in one place). Rename anytime.
> This file is the single source of truth for the project. Read it fully before writing any code.

---

## 0. How you (Claude Code) must work on this project

1. **Build phase by phase.** Only build the phase I ask for. Never start the next phase on your own.
2. **Plan first.** At the start of each phase, show me a plan (files, DB tables, screens) and wait for my OK.
3. **Small, working steps.** After each module, make sure `npm run build` and `npm run lint` pass, then tell me how to test it in the browser.
4. **Ask, don't guess,** when a business rule is unclear.
5. **Use current, stable versions** of every library and follow their current official docs (APIs change — check before using).
6. **Never hardcode UI text.** Every visible string goes through the translation files (English + Tamil).
7. Keep a `PROGRESS.md` file updated: what's done, what's pending, known issues.

---

## 1. What we are building

A simple, mobile-friendly business management app for **small businesses in Tamil Nadu** — garment units in Tiruppur, godowns, and raw-material suppliers in Coimbatore.

The owner is **not technical**. Staff may have basic phones and slow internet. The app must feel simple, clear and trustworthy — like a well-organised register book, not like complex ERP software.

**Core business flow the app covers:**

```
Enquiry → Quotation → Follow-up → Order → Production → Dispatch/Invoice → Payment → Repeat order
```

**The three problems the app solves (in order of importance):**
1. Money stuck with customers (pending payments, cheques).
2. Lost orders because nobody followed up.
3. Owner not knowing order/production status without calling staff.

---

## 2. Tech stack

| Layer | Choice |
|---|---|
| Framework | Next.js (latest stable, App Router, TypeScript, Server Actions) |
| Styling | Tailwind CSS + shadcn/ui components + lucide-react icons |
| Database | MariaDB (MySQL-compatible), installed with apt on Linux. Database `pettagam`, user `pettagam` |
| ORM | Prisma (MySQL provider; follow current Prisma docs for MariaDB setup) |
| Validation | zod (validate every form and server action on the server) |
| Auth | Email/phone + password, bcrypt hashing, httpOnly session cookie (Auth.js credentials or iron-session — pick the simpler one and explain) |
| i18n | next-intl with `en` and `ta` message files |
| PDF | HTML template → PDF using Puppeteer (needed for correct Tamil text shaping) |
| Excel import/export | SheetJS (xlsx) |
| Charts (dashboard only) | Recharts, minimal use |

**Environment:** `.env` with `DATABASE_URL="mysql://pettagam:YOUR_PASSWORD@localhost:3306/pettagam"`. The local `pettagam` user has rights to create databases, so Prisma can create its shadow database for `prisma migrate dev`. Provide `.env.example`.

---

## 3. Foundations (build these first, they are used everywhere)

### 3.1 Multi-company ready
- Every business table has a `companyId`. All queries are filtered by the logged-in user's company.
- This lets us later run many clients on one server (SaaS) without rewriting.

### 3.2 Roles and permissions
| Role | Can do |
|---|---|
| Owner | Everything, including settings, users, reports, delete |
| Sales | Customers, enquiries, quotations, follow-ups, view orders |
| Accounts | Invoices, payments, cheques, outstanding, reminders |
| Supervisor | Orders, production stages, job work, dispatch |

- Check permissions **on the server**, not just by hiding buttons.
- Staff see only what their role allows.

### 3.3 Activity log
- Log every create/update/delete: who, what, when, old value → new value.
- Owner can view it per record ("History" tab) and globally.

### 3.4 Company settings
- Company name, address, GSTIN, state (default Tamil Nadu, state code 33), logo, phone, email.
- Bank details, **UPI ID** (for payment links/QR).
- Quotation/invoice number prefixes and next numbers (e.g. `QT-2526-0001`, financial-year aware: April–March).
- Default payment terms (credit days), default follow-up days.
- Default document language (English/Tamil).

### 3.5 Indian business rules
- Currency: ₹ with Indian grouping (₹1,23,456.00) using `Intl.NumberFormat('en-IN')`.
- Dates shown as DD-MM-YYYY. Financial year April–March.
- Store money as **Decimal** (never float).
- GST: if customer's GSTIN state code = company state code → **CGST + SGST** (split equally); otherwise → **IGST**. Customers without GSTIN → treat as same-state unless state is set.
- Each item has HSN/SAC code, unit (pcs, kg, mtr, dozen, bag, roll), GST rate (0, 5, 12, 18, 28).
- Phone numbers stored with country code (+91), validated as 10-digit Indian mobiles.

---

## 4. UI / UX requirements (very important)

The client must understand everything **without training**.

### Layout
- **Mobile-first.** Bottom navigation bar on mobile (5 items max: Home, Customers, Quotes, Orders, Money). Collapsible sidebar on desktop.
- Top bar: company name, **language toggle (English / தமிழ்)**, user menu.
- Max 1–2 primary actions per screen, as large clear buttons. Minimum tap target 44px.

### Clarity
- Every list shows the **most important info at a glance** (name, amount, status, days overdue) — no need to open the record.
- Status always shown as **coloured badge + text** (never colour alone):
  - Green = Paid / Completed / Won
  - Amber = Pending / Due soon / In progress
  - Red = Overdue / Late / Lost
  - Grey = Draft / Closed
- Plain words, no jargon. Say "Money to receive" not "Accounts receivable". Say "Follow up today" not "Pending tasks".
- Big numbers on the dashboard, small labels under them.

### Helpfulness
- **Empty states** with a one-line explanation and a button (e.g. "No customers yet — Add your first customer or Import from Excel").
- **First-login setup checklist**: company details → add items → import customers → create first quotation.
- Search bar on every list (by name, phone, number). Filters as simple chips (Today / This week / Overdue).
- Success toasts ("Quotation sent ✓"), confirm dialogs before delete, loading skeletons, friendly error messages.
- Forms: only essential fields required; advanced fields under "More details". Phone field opens numeric keypad. Remember last-used values where sensible.

### Language (English + Tamil)
- Full UI in both languages via `messages/en.json` and `messages/ta.json`. User's choice is saved per user.
- Use **natural, simple Tamil** that a shop owner uses — not formal/literary Tamil. Keep common English business words where Tamil speakers use them (GST, invoice, order, PDF) — e.g. "Invoice அனுப்பு".
- Fonts: Noto Sans Tamil + Inter (via next/font). Tamil text is longer — layouts must not break or overflow.
- PDFs (quotation, invoice, challan) can be generated in English or Tamil (choose per document; default from settings).

### Look and feel
- Clean, light theme, white cards on light grey background, one brand colour (deep blue or teal), generous spacing, rounded corners.
- Must look professional and trustworthy on a cheap Android phone and on a laptop.
- Test every screen at 360px width.

---

## 5. WhatsApp approach (for now)

- Use **click-to-chat links** (`https://wa.me/91XXXXXXXXXX?text=...`) — free, no Meta approval needed. Tapping "Send on WhatsApp" opens WhatsApp with the message ready; the user taps send.
- wa.me links **cannot attach files**, so each PDF gets a **secure public link** (random unguessable token, can be revoked, optional expiry). The message includes this link.
- All message texts are **editable templates** in settings, in English and Tamil, with placeholders like `{customer_name}`, `{amount}`, `{due_date}`, `{link}`, `{upi_link}`.
- Log every WhatsApp send in the activity log (who sent what to whom, when).
- Design the sending code behind one function (`sendWhatsApp()`) so we can switch to the official WhatsApp Business API later without touching screens.

---

## 6. Features by phase

### PHASE 1 — Demo / MVP (build first)

**1. Auth & users**
- Login, logout, owner creates staff users and assigns roles, change password.

**2. Company settings** (section 3.4)

**3. Customers**
- Fields: business name, contact person, phone (+ WhatsApp number if different), email, GSTIN, address, area/city, state, credit limit, credit days, tags, notes.
- **Excel import** with a downloadable template, column mapping, preview, and error report (row-wise). This is critical for onboarding.
- **Duplicate check by phone** when adding/importing.
- Customer detail page: summary (total business, outstanding, last order date), tabs for Quotations, Orders, Invoices, Payments, Follow-ups, History.
- One-tap Call and WhatsApp buttons.

**4. Items master**
- Name, HSN, unit, GST rate, default rate, category. Excel import.

**5. Enquiries / leads**
- Quick-add (name, phone, what they want, source). Sources: WhatsApp, Phone call, Walk-in, IndiaMART, Reference, Other.
- Status: New → Quoted → Won / Lost (with lost reason). Convert enquiry → customer + quotation in one click.

**6. Quotations**
- Create from customer or enquiry. Line items from items master, qty, rate, discount, GST auto-calculated (section 3.5), notes, validity date, terms.
- **Show "Last rate given to this customer" for each item** while quoting.
- Revisions: v1, v2, v3 — keep history.
- PDF with company logo, GST breakup, bank + UPI details, terms.
- "Send on WhatsApp" with PDF link.
- Auto-create follow-up tasks (e.g. day 2 and day 5, configurable).
- Status: Draft, Sent, Won, Lost, Expired. **Convert to Order** in one click.

**7. Follow-ups**
- Task with customer, due date, note, assigned staff. "Today", "Overdue", "Upcoming" views.
- Mark done with outcome note; option to schedule next follow-up.

**8. Orders (basic)**
- Created from quotation or directly. Order number, customer, items, delivery date, advance received, status (Confirmed / In progress / Ready / Dispatched / Completed / Cancelled).

**9. Invoices**
- Create from order (full or partial), GST invoice PDF, send on WhatsApp.
- Opening balance entry per customer (so old dues can be loaded on day one).

**10. Payments & outstanding**
- Record payment (full/part) against one or more invoices; modes: Cash, UPI, Bank transfer, Cheque.
- **Outstanding screen** ("Money to receive"): customer-wise total, with ageing buckets 0–30, 31–60, 61–90, 90+ days. Sort by most overdue.
- **One-tap payment reminder on WhatsApp** including amount, due date, and a **UPI payment link** (`upi://pay?pa=...&pn=...&am=...&tn=...`) plus a QR code on the public page.

**11. Cheques / PDC**
- Record cheque: number, bank, amount, cheque date, customer, linked invoices.
- Status: Received → Deposited → Cleared / Bounced. "Cheques due this week" list. Bounced cheque re-opens the invoice due.

**12. Owner dashboard (Home)**
- Big cards: Money to receive, Overdue amount, Received this month, Open orders, Follow-ups today, Quotes pending.
- Lists: Top 5 overdue customers, Today's follow-ups, Orders due this week.
- **Daily summary**: a "Today's summary" screen the owner can share to himself on WhatsApp in one tap (enquiries, quotes sent, orders, money received, money pending). (Auto-send at 8 pm comes later with the WhatsApp API.)

**13. Demo data seed**
- A seed script (`npm run seed`) that loads realistic **sample data for a fictional Tiruppur knitwear unit** ("Sri Valli Knit Fashions", Tiruppur) — clearly fictional names:
  - 15 customers (buyers/traders in Tiruppur, Coimbatore, Erode, Chennai, Bengaluru), with GSTINs in correct format.
  - 20 items: cotton round-neck T-shirts, polo T-shirts, kids wear, knit fabric (kg), rib fabric, etc., with realistic HSN codes and GST rates.
  - Enquiries in all statuses, 12 quotations, 8 orders, 15 invoices, payments, 4 cheques (one bounced), follow-ups for today/overdue.
  - Outstanding amounts spread across all ageing buckets so the dashboard looks real in a demo.
- Demo login users for each role. A `npm run seed:reset` to wipe and reload.

---

### PHASE 2 — after first 2–3 clients (do NOT build until asked)

**Production tracking**
- Order stages configurable per company (garment default: Yarn → Knitting → Dyeing → Compacting → Cutting → Printing/Embroidery → Stitching → Checking → Ironing → Packing → Dispatch).
- Update stage with qty done, date, note, and **photos** (sample approval, QC).
- **Late-order alerts**: delivery date near but order still in an early stage.

**Job work**
- Job work out: goods sent to an outside unit (process, qty/weight, rate, expected return date).
- Job work in: goods received back, shortage/wastage, pending balance per job worker.
- Job worker list and pending summary.

**Buyer status link**
- Secure public link per order showing current stage, expected delivery, and approved photos. Share on WhatsApp. Reduces "where is my order?" calls.

**Dispatch**
- Delivery challan PDF, partial dispatch, transporter name, LR number, vehicle number, e-way bill number (stored field only — no e-way bill API yet).

**Smart alerts**
- Credit-limit warning when a new order/invoice exceeds the customer's limit or they have 90+ day dues.
- Dormant customers: no order in X days (default 60) → "Call them" list.
- Re-order reminders: customers who buy in a regular cycle (detect average gap) → remind sales staff.

---

### PHASE 3 — only if a paying client needs it (do NOT build until asked)

**Godown / stock**
- Stock in/out with location and rack. Goods stored per owner (for godowns storing others' goods), storage rent by days / bags / area. Low-stock alerts. Batch/lot tracking.

**Reports**
- Sales by customer/item/month, top customers, quotation win rate and lost reasons, collection report, staff-wise follow-up performance. Export to Excel/PDF.

**Integrations**
- Export invoices/payments for Tally (Excel/CSV first; Tally XML import format later).
- Official WhatsApp Business API (automatic reminders, 8 pm summary) — swap inside `sendWhatsApp()`.

---

## 7. Non-functional requirements

- Fast on slow 4G: server-side rendering, paginated lists (20 per page), no heavy client libraries on list pages.
- Installable as a **PWA** (home-screen icon, works offline for viewing recent data is a bonus, not required).
- Security: hashed passwords, server-side permission checks, zod validation, no secrets in client code, rate-limit login.
- Daily database backup script (mysqldump) with instructions for the Linux server.
- Clean folder structure, reusable components (DataTable, StatusBadge, MoneyText, PhoneLink, WhatsAppButton, EmptyState, PageHeader).
- README with: local setup on Linux + MariaDB, seed demo data, deploy on a Linux server (Node + MariaDB + PM2 + Nginx).

---

## 8. Definition of done for each module

- [ ] Works on 360px mobile and desktop
- [ ] All text in both English and Tamil
- [ ] Server-side validation and permission checks
- [ ] Empty, loading and error states designed
- [ ] Activity log entries created
- [ ] Demo seed data covers it
- [ ] `npm run build` passes with no errors
- [ ] PROGRESS.md updated

---

## 9. Kickoff prompts (copy-paste into Claude Code)

**Start of project:**
> Read PROJECT_SPEC.md fully. We are building PHASE 1 only. First, show me your plan: folder structure, Prisma schema (all Phase 1 tables), list of screens, and the order you will build modules in. Don't write code until I approve the plan.

**After plan approval:**
> Plan approved. Set up the project (Next.js, Tailwind, shadcn/ui, Prisma with my local MariaDB, next-intl en/ta), then build Foundations (section 3) and Auth. Stop and tell me how to test.

**For each next module:**
> Build the next module from Phase 1: [module name]. Follow section 4 UI rules and section 8 definition of done. Stop when done and tell me how to test.

**UI polish pass:**
> Review every Phase 1 screen against section 4 of PROJECT_SPEC.md at 360px and desktop width. List the problems first, then fix them.
