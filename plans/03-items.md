# Step 3: Items (plan)

> Status: **approved with all defaults, and built** (23-12-2026). Written 22-12-2026 against `PROJECT_SPEC.md` §3.5 and
> §6.4 and `PHASE1_PLAN.md` (§3 Q1 and defaults 6 and 9, §6 screens, §7 roles, §8 step 3).
>
> **Decided while building** (not spelled out below; say so if you want any of it different):
> - Import, "Update items I already have": if the file's **unit differs** from the saved item's, the rate isn't replaced
>   either. A price per kg must not land on an item sold by the piece.
> - A price list with **only names and rates** is enough to update items; unit and GST may be missing there.
> - A rate of **0** in a file means "no rate" and never empties a saved one. Rates with more than 2 decimals (from Excel
>   formulas) are rounded to paise.
> - "Nil rated" and "Exempt" are read as 0% GST. "Nil" alone is a problem row, because it can also mean "nothing typed".
> - Saving or going back returns to the same place in the list (search, chip and page).
> - The check step of both imports has a separate list of what will change, and "Show all rows".

## What you'll be able to do
Keep one list of everything you sell or do (T-shirts, fabric, job work) with HSN, unit, GST rate, usual rate and
category; search it and filter by category; import it from Excel or Tally, and undo that; update many rates at once
from Excel. Quotations, orders and bills (steps 6 to 8) pick their lines from this list.

---

## 1. Questions (I need your answer)

**Q1. Is the rate you type before GST or including GST?**
→ *My default:* **before GST.** The field says "Rate (before GST)", and GST is added on the quotation or bill. The
approved GST calculation already works this way, and it's how trade rates are usually quoted.
Alternative: a switch on each item, "this rate includes GST". It suits shops that sell at MRP, but every quotation
and bill calculation then has to handle both.

**Q2. An imported row has the same name as an item you already have.**
For customers, "update existing" only fills empty fields. For items, the usual reason to import again is a **new
price list**, so that rule would make it useless.
→ *My default:* skip the row, unless you tick **"Update items I already have"**. Then the **rate is replaced**, and the
check step shows old → new for each item before anything is saved. HSN, category and description are only filled in
when empty. A different unit or GST rate is never changed, only pointed out. Undo puts the old rates back.
This comes with one small button that isn't in the spec: **Download my items**, the same Excel sheet already filled
in, so you change the rates and upload it again. Say no if you don't want it.
Alternative: the same as customers (never replace anything).

**Q3. Are six units enough?** The spec has pcs, kg, mtr, dozen, bag and roll.
→ *My default:* **keep the six.** "Nos", "Pieces", "Kgs" or "Metres" in a file are understood. "Set", "Pair" or "Box"
become problem rows.
Alternative: add **set, pair and box** now. Choose this if your first clients sell kids wear sets or innerwear by the
box. It's one small database change, and just as easy later.

**Q4. May two items have the same name?**
→ *My default:* **no.** You see "You already have this item: **Open X**", and it isn't saved. When quoting you pick by
name, so two "Cotton T-shirt" entries with different rates would lead to wrong quotes. Capitals and extra spaces don't
count as a difference.
Alternative: only a warning, as with customers.

---

## 2. Defaults I'll use unless you say otherwise
1. **Required:** name, unit (starts at pcs) and GST rate (you must pick it, so a wrong tax rate is never saved by
   accident). HSN, rate, category and description are optional. No rate means you type it in each quotation.
2. **GST rates:** 0, 5, 18 and 40, as you approved in the Phase 1 plan. The spec's 12 and 28 ended on 22-09-2025.
3. **The ₹2,500 rule for garments.** Garments (HSN 61 and 62) are 5% up to ₹2,500 a piece and 18% above that. If an
   item's rate and GST don't fit this, the form shows a hint (for items sold by the piece, or by the dozen ÷ 12). It
   never blocks and never changes the rate by itself.
   The price on a bill can differ from the usual rate, so quotations (step 6) will repeat this hint on each line.
   Please have your accountant confirm the rule before real bills go out.
4. **HSN / SAC:** 4, 6 or 8 digits. It can be left empty, but the item then shows an amber **"No HSN"** badge, because
   bills to GST-registered buyers need it: 4 digits, or 6 when turnover is above ₹5 crore. HSN codes you already use
   are suggested as you type.
5. **Category:** one per item, free words ("T-shirts", "Fabric", "Job work"), with suggestions from the ones already used.
6. **List:** A to Z, 20 per page. Search by name, HSN or category. Chips: All, the most-used categories, No HSN,
   Deleted (owner). Each item shows its rate with the unit, "₹185.00 / pcs", and its GST rate.
7. **Roles, as approved:** Owner everything; Sales add and edit; Accounts view. The **Supervisor sees items without
   rates** (approved default 9), and the server doesn't send the rates at all. Import, undo and Download my items are
   owner only, as you chose for customers.
8. **Changing an item changes only new documents.** Quotations, orders and bills keep their own copy of the name, HSN,
   unit, rate and GST. Once an item is used in one, its **unit can't be changed**, or "last rate ₹400" per kg would
   become ₹400 per piece. You add a new item instead.
9. **Delete (owner):** it asks first, then hides the item. Old documents don't change. Restore is under the Deleted
   chip, and is refused while another item uses the same name. Adding an item with a deleted item's name is allowed;
   the owner is offered **Restore X** first.
10. **Import, when the file says nothing:** many Tally lists have no GST rate. The match step asks "When a row has no
    GST rate, use …" and the same for the unit. If you pick nothing, those rows are problem rows. The app never guesses.
11. **Old 12% or 28% in a file** is a problem row with a clear message. 12% became 5% for some goods and 18% for others,
    so a person has to decide.
12. **Import limits** are the same as for customers: .xlsx, .xls or .csv, first sheet, 2 MB, 5,000 rows.

---

## 3. Screens

| Route | Who | What's on it |
|---|---|---|
| `/items` | all four roles (Supervisor without rates) | search, chips, **Add item** (Owner, Sales), **Import from Excel** (owner). Phone: a card per item (name, category, rate / unit, GST, HSN). From 768 px: a table. Empty: "No items yet" with Add and Import buttons |
| `/items/new` | Owner, Sales | name, unit, GST rate, rate (before GST); **More details**: HSN / SAC, category, description |
| `/items/[id]/edit` | Owner, Sales | the same form, with **History** below it (old → new rates) and Delete (owner). A deleted item shows Restore instead of the form |
| `/items/import` | Owner | the same steps as customers: template or Download my items → upload → match columns → check → import; past imports with Undo |
| `/items/import/[id]` | Owner | result: added, updated, skipped, problem rows to download, **Undo this import** |

There's no separate item page, as in the approved screen list: tapping an item opens its form. Accounts and the
Supervisor see everything they're allowed to on the list itself. On phones, Items is in the top menu, not the bottom bar.

## 4. What the import understands
- **Columns:** name, HSN, unit, GST rate, rate, category, description. English, Tamil and usual Tally / Busy headings
  ("Stock Item", "Particulars", "HSN/SAC", "UOM", "Tax %", "Selling Price", "Stock Group"…).
- **Values as people write them:** "5%", "GST 5%" or an Excel percent cell; "Nos", "PCS", "Kgs", "Mtrs"; "₹1,250.00".
- **Problem rows (left out):** no name; unknown unit; missing or old GST rate; a wrong HSN or rate.
- **Warnings (imported):** the same name twice in the file (the first good row wins); an HSN that lost its first zero
  in Excel (902 → 0902, put back); a GST rate that doesn't fit the ₹2,500 rule; a unit or GST rate different from the
  saved item.
- **Undo:** items it added move to Deleted, unless already used in a document. Rates it replaced go back to the old
  value, unless someone has changed them since.

## 5. Database
No new tables and no migration: `Item` and the import type `ITEMS` exist since step 1. (Set, pair and box in Q3 would
be one small migration.)

## 6. Files

```
src/app/(app)/items/
  page.tsx  new/  [id]/edit/  import/  import/[id]/     screens, each with loading.tsx
src/app/api/items/import-template/route.ts   template, or my items filled in (?with=items)
src/features/items/
  schemas.ts (+ test)       form rules; the ₹2,500 hint
  queries.ts                list, search, categories, same-name check; no rates for the Supervisor
  actions.ts                create, update, delete, restore
  import-fields.ts  import-rows.ts (+ test)  import-check.ts  import-actions.ts
  components/               item-form, item-list, category and HSN suggestions, delete / restore
src/lib/units.ts (+ test)   the units: labels, and other ways to write them
src/lib/permissions.ts      new: items.import, items.viewRates
src/components/layout/nav-items.ts  Items: ready
src/server/activity-log.ts  new type: item
messages/en.json, ta.json   items.*
prisma/seed/data/items.ts   20 demo items; prisma/seed/files/sample-items.xlsx
```

**Shared import code.** Reading files, matching columns, temporary uploads and most of the step screens' parts already
work for any list. The upload and match actions, the wizard pages and the problem-rows download are still written for
customers, and so are some texts ("6 new customers"). I'll move the shared part into `src/features/imports/` instead of
copying it, so **the Customers import is touched too**. Its tests stay, and I'll run its sample file through again, undo included.

The item form is made so the quotation screen can open it as "+ New item" in step 6. No new packages.

## 7. Demo data
20 items for Sri Valli Knit Fashions: round-neck and polo T-shirts, kids wear, leggings, innerwear, hoodies, knit and
rib fabric by the kg, job work, and an 18% item so a demo bill can show two GST rates. I'll check each HSN code and rate
while writing them. A practice Excel file with deliberate mistakes comes with them.

## 8. Checks before I hand it over
`npm run typecheck`, `npm run lint`, `npm test` (new tests for units, GST and HSN reading, row checks) and
`npm run build`; a click-through at 360 px and on desktop as all four roles, in English and Tamil; a check that no rate
reaches the Supervisor's browser; a 5,000-row import; the Customers import again; then PROGRESS.md and README.

## 9. Not in this step
"Last rate given to this customer" and "+ New item" inside a quotation (step 6), stock and purchase prices, sizes and
colours as separate items (they go in the line description, as approved), item photos, and rate lists per customer.

## Sources for the tax rules (read 22-12-2026)
- ₹2,500 limit and 5% / 18%: [Ministry of Textiles, PIB](https://pib.gov.in/PressReleasePage.aspx?PRID=2163905),
  [CAclubindia](https://www.caclubindia.com/news/gst-rate-on-apparel-rationalised-18-percent-tax-for-garments-above-rs-2500-25945.asp).
  I found no newer change, but I didn't read the notification itself.
- HSN digits: [ClearTax](https://cleartax.in/s/mandatory-hsn-code-reporting-gstr1-1a),
  [Tally Solutions](https://tallysolutions.com/gst/hsn-code-on-invoices-mandatory-from-1st-april-2021/).
