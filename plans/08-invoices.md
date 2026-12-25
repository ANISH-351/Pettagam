# Step 8: Invoices (plan)

> Status: **approved with all defaults and built, 25-12-2026.** Written 25-12-2026 against `PROJECT_SPEC.md` §3.5, §5 and §6.9, and `PHASE1_PLAN.md`
> (§3 defaults 1, 2, 3, 7, 8 and 10, §6 screens and badge colours, §7 roles, §8 step 8). What was decided
> while building is at the end.

## What you'll be able to do
Make a GST invoice from an order in a few taps, for all of it or only the part that goes out today, or write one directly for a
small sale. Send it on WhatsApp with a link to the PDF, or print it in three copies. The advance is taken off by itself. Old dues
from before the app go in as old bills, so that from step 9 on you see everything a customer owes in one place.

---

## 1. Questions (I need your answer)

**Q1. A mistake in an invoice: change it, or cancel it and make a new one?**
GST wants every number accounted for, and the buyer must not hold another invoice than you do.
→ *My default:* **it can be changed until it is given to the buyer,** that is, sent on WhatsApp, printed or saved as PDF.
Before that the invoice page shows everything as it will be printed, so you can check it there. Afterwards only the owner can
cancel it, with a reason. **Make again** then opens a new invoice with everything filled in. The cancelled one keeps its number.
Alternative: an invoice can never be changed, only cancelled. Stricter, but every typing mistake uses up a number.

**Q2. May an invoice have an earlier date?**
→ *My default:* **yes, back to the date of the last invoice, but not before it.** That way numbers and dates always run in the
same order, which is what an auditor looks for. A date in the future is refused. The date starts on today.
Alternative: any date in this financial year. Then number 0045 can be older than 0044.

**Q3. May you bill more than was ordered?**
Fabric in kg never comes out exactly, and garments often go out a few pieces over.
→ *My default:* **yes, with a warning** ("20 pcs more than ordered"). You can also bill less. What is missing stays "still to
bill" until you make another invoice or mark the order as Completed.
Alternative: more than ordered is refused, and the order has to be changed first.

**Q4. An order of ₹2,00,000 with ₹50,000 advance is billed in two parts. Where does the advance go?**
→ *My default:* **to the first invoice, as much as fits;** what is left goes to the next one.
Alternative: shared by size, so an invoice for half of the order takes ₹25,000.

---

## 2. Defaults I'll use unless you say otherwise

**Making an invoice**
1. **Make invoice** on an order opens the form with everything that isn't billed yet: change a quantity, or take a line out. It
   works at every step of the order, but not while its rates are still to be checked, as agreed in step 7.
2. **Rates, discounts and GST come from the order.** You can change a rate; the form then shows the ordered one. A discount in
   rupees is shared by quantity: 400 of 1,000 pieces take 40% of it.
3. **More items can be added**, like transport or packing. They come from your Items list, as everywhere.
4. **Without an order:** pick the customer and the items, as in the order form. Accounts pick from existing customers and items.
5. **One invoice belongs to one order.** Two orders on one lorry make two invoices.
6. **No drafts.** Saving gives the number (`INV-2627-0001`), so no number is ever missing. To go on from Tally in the middle of
   the year, set the next number in Settings → Numbers and terms before the first invoice.
7. **Due date** = invoice date + the customer's credit days, or your usual ones. It can be changed on the invoice.
8. **Name, address, GSTIN and state of the buyer are kept as they were**, as approved. Changing the customer later doesn't touch
   old invoices. A different **delivery address** can be added, and the buyer's PO number is taken over from the order.
9. **Rates on an invoice count as "last rate"**, like those of an order.
10. **The app warns, but doesn't block,** when an item has no HSN code, or when the buyer's address is missing although the
    invoice needs it (a buyer with a GSTIN, or ₹50,000 and more).

**Order and invoice together**
11. **The order shows** what is billed and what is still open, for each item, and lists its invoices. Making an invoice doesn't
    move the order to Dispatched: that stays one tap by the owner or Supervisor.
12. **What is billed is fixed on the order.** Its quantity can't go below the billed one, a billed item can't be removed, and
    the order can't be cancelled until its invoices are.
13. **The Supervisor sees nothing of invoices.** Only when they lower a quantity too far, the app tells them how many are billed.

**Advance**
14. **The advance of the order is taken off by itself** (Q4). If the invoice is smaller, the rest waits for the next one.
15. **Other money you still hold for this customer** is taken off their next invoice, as approved: the advance of a cancelled
    order, or what was too much on a finished one. The advance of another open order stays with that order.
16. **Cancel an invoice** and its advance is free again. **Cancel a receipt** and the invoice is open again by that amount.
17. **On the paper the full total stands**, without the advance, because the PDF must look the same each time it is opened. The
    buyer's page and the WhatsApp message show the advance and what is left to pay.

**The PDF and the message**
18. **The heading follows the law:** "Tax Invoice" when GST is charged, "Bill of Supply" when all items are at 0%, and "Invoice"
    while your company has no GSTIN.
19. **On it:** logo, your details and GSTIN, number, dates, order and PO number, buyer with GSTIN and state code, delivery
    address, place of supply, items with HSN, quantity, rate, discount, taxable amount and GST, a tax summary per HSN code,
    round-off, total in figures and words, "Reverse charge: No", bank and UPI details, terms, and a place to sign.
20. **Copies:** the buyer's link gives "ORIGINAL FOR RECIPIENT". **Print** makes three in one go: original, "DUPLICATE FOR
    TRANSPORTER" and "TRIPLICATE FOR SUPPLIER"; two when it is only job work. These marks and the amount in words stay in
    English on a Tamil invoice too.
21. **Send on WhatsApp** works like a quotation: English or Tamil, the text can be changed first, and the buyer's page needs no
    login. The link can be switched off. **Mark as given** is for a printed one.
22. **A cancelled invoice** says so on its page, on the buyer's page and across the PDF. It can't be opened again.
23. **Cancelling one from an earlier month** shows a warning: if your GST return for that month is filed, your accountant may
    need a credit note instead. Credit notes aren't in Phase 1, as approved.

**Old dues**
24. **Add old dues** on the customer: date of the old bill, the amount still open, and the bill number. If you only know a total,
    leave the number empty; the app writes `OLD-0001`.
25. **They count as unpaid bills** with their own date, so they are as old as they really are. They have no PDF and don't count
    as sales. They can be changed until money is set against them.
26. **From Excel:** the customer import gets three more columns (old due, date, bill number), one old bill per customer. More of
    them are added by hand. "Undo this import" takes them out again.

**Who sees and does what** (as approved)

| | Owner | Sales | Accounts | Supervisor |
|---|---|---|---|---|
| See, make, change and send invoices | ✓ | – | ✓ | – |
| Cancel an invoice or an old bill | ✓ | – | – | – |
| Add and change old dues | ✓ | – | ✓ | – |
| Excel import with old dues | ✓ | – | – | – |
| What a customer owes in total | ✓ | ✓ | ✓ | – |

27. **A customer with unpaid bills can't be deleted**, as approved in step 2.

---

## 3. Screens

| Route | Who | What's on it |
|---|---|---|
| `/invoices` | Owner, Accounts | number, customer, amount, what is left, due date, status. Starts on **Unpaid**, the oldest due date first. Chips: Unpaid · Overdue · Paid · Cancelled · All. Search by number, customer, mobile, order or PO number. Above the list: how many, and how much is still to come. Old bills have a small "Old bill" mark |
| `/invoices/new` | Owner, Accounts | from an order (`?order=…`) or directly; the total and "Advance taken off" stay at the bottom of the screen |
| `/invoices/[id]` | Owner, Accounts | the invoice as it is printed, status, what is left, **Send on WhatsApp** · **Print** · PDF in English or Tamil · Mark as given · Change · Cancel · Make again, the advance on it, a link to the order, how often the buyer opened it, history |
| `/invoices/[id]/edit` | Owner, Accounts | the same form, until it is given to the buyer (Q1) |
| `/orders/[id]` | as before | **Make invoice**, billed and still open per item, its invoices (Owner, Accounts) |
| `/customers/[id]` | as before | the **Invoices** tab ("Soon" until now), **New invoice**, **Add old dues**. At the top: "To receive ₹…", red when something is overdue; for Owner and Accounts also "Billed this year ₹…" |
| `/customers/[id]/old-dues` | Owner, Accounts | the old bills of this customer, add and change |
| `/settings/messages` | Owner | the invoice message in English and Tamil joins the quotation message |
| `/p/[token]` | anyone with the link | the invoice, total, advance, what is left and by when, Download PDF, Call, WhatsApp |

**Invoices** gets ready in the menu, and in the bottom bar of Accounts.

**Badges, as approved:** Paid green; Unpaid and Part paid amber; Overdue red with the days; Cancelled grey.

**The first message texts** (the owner can change them):

> Hello {customer_name},
> Here is our invoice {number} for {amount}. To pay: {balance}, by {due_date}.
> {link}
> Thank you.
> {company_name}

> வணக்கம் {customer_name},
> எங்கள் invoice {number}, மொத்தம் {amount}. கட்ட வேண்டியது {balance}, {due_date}-க்குள்:
> {link}
> நன்றி.
> {company_name}

## 4. Technical choices
- **One small database change**, applied with `npm run db:deploy`. There are no invoices yet, so nothing can get lost:
  - when an invoice was given to the buyer (Q1), and the buyer's PO number on it;
  - from which Excel import an old bill came, for "Undo";
  - the rule "a number exists only once" is kept for your own invoices, but lifted for old bills: bill 512 of last year and bill
    512 of the year before can both still be open.
- **Saving an order changes.** Today it replaces all lines of the order, and an invoice would lose the line it belongs to. From
  now on each line keeps its identity. Orders are touched by this, so I'll test them again.
- **All money of one customer is handled one after the other** (the customer is locked for that moment): two people billing the
  same order or using the same advance at the same time can't do it twice. Recording and cancelling an advance join this.
- **One function works out what is paid and what is left** on an invoice. Payments (step 9) and cheques (step 10) will use it.
- **Shared with quotations:** the form, the A4 layout, the PDF maker, the send panel and the buyer's page. What only knew
  quotations until now moves to `src/features/documents/`; quotations are tested again.
- **No new package.**

## 5. For your accountant
I checked the current invoice rules on the [GST website](https://cbic-gst.gov.in/gst-invoice-rules.html) (page of 21-09-2026):
what has to be on it, the ₹50,000 rule for buyers without GSTIN, and the three marked copies are in the plan above. Please have
these confirmed before the first real invoice, because I couldn't find them on an official page or they depend on your business:
- **HSN digits.** Other sites say 4 digits up to ₹5 crore turnover and 6 above it. The app prints the code you gave the item.
- **E-invoice (IRN and QR code from the government).** Other sites say it is a must above ₹5 crore turnover, and one mentions a
  proposal to lower that to ₹2 crore. The app can't make them, as approved in Phase 1. A business above the limit can't use
  these invoices for buyers with a GSTIN.
- **Advance for job work.** Job work is a service, and for services GST is already due when the advance comes in. For goods it
  isn't. The app doesn't work out GST on advances.
- **Signature.** The invoice must be signed. The PDF has a place for it; ask whether that is enough when you only send it on
  WhatsApp.
- **Composition scheme.** Such a business may not charge GST and needs other words on the bill. The app doesn't support it.

## 6. Files

```
prisma/schema.prisma, prisma/migrations/…_invoices/             the change above
src/app/(app)/invoices/
  page.tsx  new/page.tsx  [id]/page.tsx  [id]/edit/page.tsx     each with loading.tsx
src/app/(app)/customers/[id]/old-dues/page.tsx                  with loading.tsx
src/app/print/invoice/[id]/, src/app/api/invoices/[id]/         print page, PDF, send
src/features/invoices/
  schemas.ts (+ test)       form rules, the date rule (Q2)
  status.ts (+ test)        unpaid, part paid, paid, overdue; what may still be changed
  from-order.ts (+ test)    what is still to bill, share of a discount, more than ordered
  document.ts (+ test)      heading, copies, HSN summary, everything on the paper
  list-url.ts (+ test)      search, view and page in the address
  queries.ts, start.ts      list, detail, a customer's invoices; what the form starts from
  actions.ts, send.ts       save, change, cancel, mark as given, send
  old-dues.ts               add, change and cancel old bills
  components/               form, list, badge, actions, old dues, "billed" on the order
src/features/payments/
  settle.ts (+ test)        takes advances off an invoice and frees them again; paid and left
  actions.ts                cancelling a receipt opens its invoices again
src/lib/amount-in-words.ts (+ test)                             "Rupees One Lakh Forty Nine Thousand … Only"
src/features/documents/     send panel, buyer's page and PDF parts shared by quotations and invoices
src/features/orders/        lines keep their identity; billed amounts; limits after billing
src/features/customers/     Invoices tab, To receive, no deleting with unpaid bills; import with old dues
src/features/messages/      each message has its own placeholders (due date, amount left)
src/server/public-links.ts  links for invoices
src/server/activity-log.ts  new type: invoice
src/components/layout/      Invoices: ready
messages/en.json, ta.json   invoices.*
prisma/seed/data/invoices.ts, prisma/seed/invoices.ts           demo invoices
```

## 7. Demo data
15 bills, as the spec asks, with dates counted from today: 12 invoices and 3 old bills. Among them two parts of one order, one to
Bengaluru (IGST), one with two GST rates, one paid by its advance, some part paid, some overdue, one cancelled, and dues from a
few days to more than 90 days old. Payments for them follow in step 9.

## 8. Checks before I hand it over
`npm run typecheck`, `npm run lint`, `npm test` and `npm run build`; then a click-through at 360 px and on desktop as all four
roles, in English and Tamil:
- **from an order:** all, a part, the rest, more than ordered, a changed rate, an item added; the parts add up to the order
  (apart from the round-off); rates still to be checked (refused);
- **directly:** CGST + SGST, IGST, 0%, no GSTIN, no HSN, no address, 100 lines;
- **numbers and dates:** no gap and no number twice, also with several people saving at the same moment; an earlier date, the
  change of the financial year on 1 April;
- **advance:** smaller and larger than the invoice, from a cancelled order, two invoices at the same moment, a cancelled receipt,
  a cancelled invoice;
- **after giving it to the buyer:** changing is refused, also when sent directly to the server; customer and company changed
  afterwards, the invoice stays the same;
- **the PDF:** 1, 30 and 100 lines, three copies, both languages, long names, cancelled; looked at page by page, amounts and
  words compared with the database;
- **old dues:** by hand, from Excel, undone, without a number, the same number twice;
- **Sales and Supervisor:** no invoice in the pages or the data behind them; refused requests sent directly to the server;
- **the database change** on the present data and on an empty database;
- **again:** orders (new, change, cancel, open again, advance), quotations (send, buyer's page, PDF), the customer import.

Outside addresses stay blocked in the test browser, so no WhatsApp page can open. Then PROGRESS.md, README and
`npm run seed:reset`.

## 9. Not in this step
**Recording payments for an invoice** comes in step 9, together with the "Money to receive" screen, reminders, and the UPI button
with QR code on the buyer's page. Until then only advances reduce what is left. Cheques are step 10, the cards on Home step 11.
Delivery challans, transporter, vehicle and e-way bill numbers, and the credit-limit warning are Phase 2 in the spec; until then
the vehicle number fits into the note. Tally export is Phase 3. Credit notes, e-invoices and e-way bills made by the app are not
in Phase 1.

## 10. Decided while building
- **Money is handled one after the other for the whole company**, not for each customer. It is simpler and safe, and takes a
  fraction of a second per save.
- **A line that is billed can't be removed from its order or go below the billed quantity.** The other lines stay free.
- **The address warning looks at the street.** A town alone is no address.
- **The invoice says so when the customer or your company details changed** since it was saved, as long as it isn't given yet.
- **Three copies in one print carry no page numbers**, only the invoice number. The buyer's single copy has them.
- **Dates in an Excel file are read day first** (03/04/26 is 3 April). A date like 12/31/2025 is refused, not guessed.
- **The import shows the total of the old dues** before anything is saved, to compare with your own list.
- **"Cr" amounts are not taken over:** that is money the customer paid in advance. The row says so.
- **Undoing an import keeps an old bill that already has money on it**, and its customer.
