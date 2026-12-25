# Step 2: Customers (plan)

> Status: **approved with all defaults, and built (22-12-2026).** Written 20-12-2026 against `PROJECT_SPEC.md` §6.3
> and `PHASE1_PLAN.md` (§3 defaults, §6 screens, §7 roles, §8 step 2).
>
> Decided while building:
> - Undoing an import moves the customers it added to **Deleted** (nothing is erased), so the owner can still restore one.
> - An import finds existing customers by mobile / WhatsApp, then GSTIN; by name only when the row has neither.
>   Deleted customers are not matched. The same rule finds repeats inside the file: the first good row wins.
> - "Update existing" doesn't fill in a GSTIN from another state than the one saved.
> - When editing, only a number or GSTIN that changed is checked for duplicates.

## What you'll be able to do
Add, find, edit and delete customers on a phone or a laptop; get a warning before adding the same mobile or GSTIN
twice; call or WhatsApp a customer in one tap; tag customers and filter by tag; import a customer list from Excel
(template, match columns, check, import) and undo an import; see each customer's history.

---

## 1. Questions (I need your answer)

**Q1. Should the Supervisor see the customer list?**
The roles table says Supervisor sees customer "names" only, but today's permission map lets every role open
Customers.
→ *My default:* **no Customers screen for the Supervisor.** They see customer names only on orders (step 7).
Customers is for Owner, Sales and Accounts.

**Q2. Landline numbers.** Many traders print a landline (0421-2234567) on their letterhead, and Tally lists often
have one in the phone column.
→ *My default:* the phone fields take **mobile numbers only**, because Call, WhatsApp and the duplicate check need
one. In an import, a landline in a phone column doesn't reject the row: the number moves into Notes and the row
gets a warning.
Alternative: a separate **Landline** field (a small database change), shown on the customer page with a Call button.

**Q3. An imported row has the same mobile as an existing customer.**
→ *My default (from the approved plan):* **skip it**. With **"Update existing customers"** ticked, the import only
**fills empty fields and adds tags**. It never overwrites something already there, so a wrong column match can't
spoil good data. Undo takes back both what it added and what it filled.
Alternative: "Update existing" overwrites fields with the values from the file.

**Q4. Who may import customers (and undo an import)?**
→ *My default:* **Owner only.** An import changes hundreds of rows at once.
Alternative: Owner and Sales (Sales can already add customers one at a time).

---

## 2. Defaults I'll use unless you say otherwise
1. **Only the business name is required.** The mobile number is asked for up front but can be left empty (old
   lists often lack one). Without it, the Call and WhatsApp buttons don't show.
2. **Duplicate warning, not a block** (approved plan, default 4). The same mobile (as a phone or WhatsApp number) or
   the same GSTIN as another customer shows "This number belongs to *X*: **Open X** / **Add anyway**". It's checked
   when you leave the field and again on save. A match with a deleted customer offers **Restore X** instead (owner).
3. **GSTIN** is optional and checked (format and check digit); it fills in the state. Without a GSTIN you pick the
   state; it starts at Tamil Nadu (your company's state). The state decides CGST + SGST or IGST on later bills.
4. **Credit limit and credit days:** Owner and Accounts set them; Accounts can change only these two fields. Sales
   sees them but can't change them. Empty credit days means the company default (Settings → Numbers & terms).
   In this step the credit limit is only stored and shown. What happens when a customer goes over it is decided in
   Orders / Invoices.
5. **Tags:** free words (for example "Wholesale", "Export", "Erode"), up to 5 per customer, with suggestions from
   tags already used. The list shows the most-used tags as filter chips.
6. **List:** sorted A to Z, 20 per page. Search by name, contact person, any part of the mobile number, GSTIN or city.
   Chips: All, the top tags, and Deleted (owner). The "outstanding" column and the With dues / Overdue chips arrive
   with step 9, when there are bills to count.
7. **Delete (owner only):** it asks first, then hides the customer. Old documents keep the name. The owner can
   restore a deleted customer from the Deleted chip. From step 8 on, a customer with unpaid bills or open orders
   can't be deleted.
8. **Customer page:** Call, WhatsApp (opens the chat; ready-made messages come with step 6), Edit. Tabs: History works
   now; Quotations, Orders, Invoices, Payments and Follow-ups show "Soon" until their step. The summary numbers
   (total business, outstanding, last order date) arrive with Orders and Invoices.
9. **Old dues in the import** ("old due amount + date" columns) are added in step 8, together with old dues.
10. **Import limits:** `.xlsx`, `.xls` or `.csv`, first sheet only, up to 2 MB and 5,000 rows. The uploaded file is
    kept on the server only until the import is done (24 hours at most).
11. The phone tab bar **Customers | Enquiries** arrives with Enquiries (step 4).

---

## 3. Screens

| Route | Who | What's on it |
|---|---|---|
| `/customers` | Owner, Sales, Accounts | search box, chips, **Add customer**, **Import from Excel** (owner). Phone: one card per customer (name, city, mobile, tags; Call and WhatsApp icons). From 768 px: a table. Empty: "No customers yet" with Add and Import buttons |
| `/customers/new` | Owner, Sales | business name and mobile up front; **More details**: contact person, WhatsApp number (if different), email, GSTIN, address, city / area, PIN code, state, credit limit, credit days, tags, notes |
| `/customers/[id]` | Owner, Sales, Accounts | name, contact person, city; **Call · WhatsApp · Edit**; details card; credit terms; tags; notes; "Added by Priya on 17-12-2026"; tabs (History now, others "Soon") |
| `/customers/[id]/edit` | Owner (all), Sales (all but credit), Accounts (credit only) | same form; "More details" opens by itself when any of its fields has a value |
| `/customers/import` | Owner | 1 Download template → 2 Upload → 3 Match columns → 4 Check → 5 Import. Below: past imports, each with Undo |
| `/customers/import/[id]` | Owner | result: added / filled / skipped / problem rows, **Download problem rows**, **Undo this import** |

The activity log screen gets two new types in its filter: Customers and Imports.

## 4. The Excel import, step by step
1. **Template:** an Excel file with the column headings in your language, plus a "How to fill" sheet.
2. **Upload:** the server reads the file (SheetJS runs on the server, not on the phone).
3. **Match columns:** each of our fields gets a drop-down of the file's columns, matched automatically by English
   or Tamil headings and by common Tally / Busy export headings ("Ledger Name", "Mobile No.", "GSTIN/UIN",
   "Pin Code"…). Three sample values sit beside each match, so a wrong match is easy to spot.
4. **Check:** every row is OK, Warning or Problem.
   - Problem (left out): no name, wrong mobile, GSTIN, email, PIN code or state.
   - Warning (imported): a landline moved to Notes; the same mobile twice in the file (the first row wins);
     matches an existing customer (skipped, or filled if you ticked "Update existing").
   - **Download problem rows** as Excel with a "Problem" column, fix them, and import that file again.
5. **Import:** all good rows go in together (all or nothing). Each new customer's history says "Added by import".
6. **Undo:** removes the customers this import added and clears what it filled, except customers already used
   in a quotation, order or bill (those stay, and it says how many).

## 5. Database
No new tables and no migration. Step 1 already created `Customer`, `CustomerTag` and `ImportBatch`. "Undo"
reads the import's own entries in `ActivityLog` to know what it filled. (If you pick the Landline field in Q2,
that's one small migration.)

## 6. Files

```
src/app/(app)/customers/
  page.tsx  loading.tsx                     list
  new/page.tsx  new/loading.tsx             add
  [id]/page.tsx  [id]/loading.tsx           detail + tabs (?tab=history)
  [id]/edit/page.tsx  [id]/edit/loading.tsx edit
  import/page.tsx  import/loading.tsx       import wizard + past imports
  import/[id]/page.tsx  import/[id]/loading.tsx  import result + undo
src/app/api/customers/import-template/route.ts   template download
src/app/api/imports/[id]/problems/route.ts       problem rows download
src/features/customers/
  schemas.ts (+ test)      customer form rules (zod)
  queries.ts               list / search / detail / tags / duplicates
  actions.ts               create, update, delete, restore, check duplicates
  import-fields.ts (+ test) the customer columns for the import engine
  components/              customer-form, customer-list (cards + table), customer-header (call / WhatsApp),
                           duplicate-warning, tag-input, credit-terms, customer-tabs
src/features/imports/      the import engine, reused by Items in step 3
  read-file.ts             SheetJS: read the first sheet, limits
  match-columns.ts (+ test) auto-match by English / Tamil / Tally headings
  check-rows.ts (+ test)   OK / warning / problem per row, duplicates in the file
  actions.ts               upload, save matches, import, undo
  components/              wizard steps, past imports, result
src/components/shared/     search-bar, filter-chips, tabs (new); state-select moves here from settings
src/server/activity-log.ts new types: customer, import; actions: restore, import, undo_import
src/lib/permissions.ts     customers.view without Supervisor (Q1), new customers.import (Q4)
src/components/layout/nav-items.ts  Customers: ready
messages/en.json, ta.json  customers.*, imports.*, activity texts
prisma/seed/data/customers.ts  15 demo customers
```

New package: **SheetJS (`xlsx`)** from its own site, cdn.sheetjs.com, as the approved plan says (the npm copy is
old and has security warnings). I'll check for its newest version when I install it.

## 7. Demo data
15 fictional buyers and traders in Tiruppur, Coimbatore, Erode, Chennai and Bengaluru, with correctly formed GSTINs,
tags (Wholesale, Retail, Export, Online…), credit terms and a few notes. Their WhatsApp number is
`DEMO_WHATSAPP_NUMBER` from `.env` (your own number), so a demo never messages a stranger; it's empty now, so
fill it in. Their own mobiles are made up, so use WhatsApp rather than Call in a demo. A sample Excel file for
trying the import goes in `prisma/seed/files/`, with a few deliberate mistakes and one duplicate.

## 8. Checks before I hand it over
`npm run typecheck`, `npm run lint`, `npm test` (new tests for the form rules, column matching and row checks) and
`npm run build`; then a click-through at 360 px and on desktop as Owner, Sales and Accounts, in English and Tamil;
then PROGRESS.md.

## 9. Not in this step
Outstanding amounts and the With dues / Overdue chips (step 9), summary numbers on the customer page (steps 7–9),
old dues (step 8), ready-made WhatsApp messages (step 6), the Enquiries tab (step 4), merging two duplicate
customers into one (later, if you want it).
