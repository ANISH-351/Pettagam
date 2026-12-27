# Progress

Build order and details: `PHASE1_PLAN.md` §8. Updated 26-12-2026.

| # | Module | Status |
|---|---|---|
| 1 | Setup + Foundations + Auth | **Done.** Database set up, demo data loaded, clicked through as all four roles at 360 px and on desktop |
| 2 | Customers | **Done.** Clicked through as all four roles at 360 px, and as the owner on desktop |
| 3 | Items | **Done.** Clicked through as all four roles, at 360 px and on desktop, in English and Tamil |
| 4 | Enquiries | **Done.** Clicked through as all four roles, at 360 px and on desktop, in English and Tamil |
| 5 | Follow-ups | **Done.** Clicked through as all four roles, at 360 px and on desktop, in English and Tamil |
| 6 | Quotations | **Done.** Tested as all four roles; screens looked at as the owner (English, 360 px and desktop) and Sales (Tamil, 360 px) |
| 7 | Orders | **Done.** Used as all four roles with a test browser, at 360 px and on desktop, in English and Tamil |
| 8 | Invoices | **Done.** Used as all four roles with a test browser, at 360 px and on desktop, in English and Tamil |
| 9 | Payments & Money to receive | **Done.** Used as all four roles with a test browser, at 360 px and on desktop, in English and Tamil. **UPI code and link still to be tried with real UPI apps** |
| 10 | Cheques | **Done.** Used as all four roles with a test browser, at 360 px and on desktop, in English and Tamil |
| 11 | Dashboard | **Done.** Used as all four roles with a test browser, at 360 px and on desktop, in English and Tamil. **Sending the summary to yourself still to be tried on a phone** |
| 12 | Demo seed, PWA, backups, README | **Done.** Tested with a test browser and a pretend server on this computer. **Still to be tried: a real phone, a real server** |

## Step 12: what's done
- **No form is lost without internet.** What was typed stays, with a message why, in every form. Buttons say it too, and their window stays
  open. One line at the top says "No internet".
- **Saving again never makes a second one,** also when only the answer was lost: quotations, orders, invoices, old bills, payments,
  advances, enquiries and follow-ups. The second save opens the first: "… was already saved".
- **The app on the phone:** own icon, opens without the address bar. Menu → **Put the app on your phone**: a button where the browser can
  do it, the steps on an iPhone, a code for the camera on a computer. Buyers' pages don't mention it.
- **No connection:** a page of our own in both languages, which goes on by itself. Nothing else is kept on the phone.
- **Protection headers** on every page: nothing from other addresses, no foreign frames.
- **Demo data** fits on any day of the year, also just after 1 April. The demo company has a logo. On a server its password is random.
- **`npm run backup`, `npm run restore`:** the whole database in one file, checked after writing; 14 days and the first of each month for
  a year. Restore shows what is in a backup, saves the present state first and asks for "yes".
- **`scripts/update-server.sh`:** one command for the first time and for every update. The old version runs until the new one is ready, and
  again if the new one doesn't answer. `deploy/` has the files for PM2 and Nginx.
- **README** in a new order, with the guide for the server and a tour of 10 minutes for a client. What to try after each step is in
  `docs/try-it.md` now.
- **Database:** no change. No new package.
- **Checks passing (26-12-2026):** `npm run typecheck`, `npm run lint`, `npm test` (552 tests), `npm run build`.

## Step 12: tested (26-12-2026)
With a test browser on the production build, on this computer; outside addresses were blocked and no message was sent.
- **22 kinds of form without internet,** with all their fields before and after; delete, language, log out and Send on WhatsApp as well.
- **The answer lost after saving:** quotation, order, invoice with and without an order, payment, advance, old bill, enquiry. Saved
  again: one of each, no gap in the numbers, all amounts add up.
- **Installing:** Chrome's own check says yes for the app and no for a buyer's page. Opened as an app, the menu line is gone.
- **46 pages,** in English or Tamil at 360 px: nothing blocked, nothing wider than the screen. PDFs open.
- **Demo data** as if on 1 January, 1 March, 1 April, 10 April and just after midnight. Two resets left another company as it was.
- **Backup and restore:** every line the same afterwards. Wrong password, full disk, a cut-off or foreign file, a restore that breaks
  halfway, restoring while the app runs: refused or put back, with a clear message.
- **A pretend server:** the update script, PM2 and Nginx with https in a temporary folder. First installation; an update while a form was
  open, which could still be saved; a version that doesn't build; one that doesn't start; two updates at once. A made-up visitor's
  address doesn't get around the login limit.
- **The same form five times at the same moment:** quotation, order, invoice, payment, advance: one of each.
- **Again:** the tests of steps 8 to 11 that save documents: invoices of orders, advances, cheques with every step taken back, payments,
  reminders, Home against the tables, all four roles, a brand-new company, month ends, 5,000 bills.
- **Not tested:** a real phone (icon, steps on an iPhone), a real server with a domain, the certificate from Let's Encrypt, starting after a
  reboot, the nightly run by cron.

## Step 11: what's done
- **Home, for each role what concerns it** (`src/features/dashboard/cards.ts`). Every number opens the list it counts and uses the same
  conditions as that list. What a role doesn't see isn't read from the database.
- **Owner:** money to receive (with cheques not cleared), overdue, received this month; open orders, follow-ups, quotes pending; top 5
  overdue customers by amount, follow-ups to do, orders due this week; money received in the last 6 months as bars.
- **Sales:** own follow-ups, quotes, new enquiries. **Accounts:** the money cards, cheques, own follow-ups. **Supervisor:** open, late
  and due orders, without prices.
- **The chart is drawn by ourselves:** no new package. Tap a bar for the exact amount.
- **Today's summary** (owner): today or yesterday in five numbers, **Send to my WhatsApp**, **Another chat**. The text can be changed
  in Settings → WhatsApp messages; every sending is in the activity log.
- **First steps** for a new company: address, item, customer, quotation. They get their ticks by themselves and go away when all are
  done, or with **Hide**.
- **Payments** has a chip "This month": what "Received this month" adds up.
- **Database:** no change. No new package.
- **Demo data:** 10 older bills, all paid, so the chart has six bars; one quotation, one order and one payment are from today.
- **Checks passing (26-12-2026):** `npm run typecheck`, `npm run lint`, `npm test` (522 tests), `npm run build`.

## Step 11: tested (26-12-2026)
With a test browser on the production build, on this computer; outside addresses were blocked and no message was sent.
- **Every card of all four roles** against sums made straight from the tables: at the start, after a payment, a cheque recorded,
  cleared, taken back and bounced, a cancelled receipt; then a follow-up done, late orders and quotations on and past their last
  day, these three set directly in the database.
- **The lists behind the cards** have as many lines, or the same sum. Follow-ups were compared with the tables only.
- **Dates:** last day of April, 1 May, 1 April; a cheque of March cleared in April; one second before and at midnight in India.
- **The summary:** today, yesterday, a day without anything; a quotation in two versions on one day; a cancelled order; waiting,
  bounced and cancelled money. The link has the right number and text, also in Tamil, with a changed text and without a mobile.
- **A new company:** all at zero, each step with its tick, Hide. The test companies were removed again.
- **Large:** ₹98 crore and a very long name at 360 px; 5,000 bills and 3,000 receipts: Home's numbers in about 0.3 seconds.
- **Other roles:** no totals and, for the Supervisor, no prices on Home or in the data behind it; `/summary` and its sending refused.
- **The chart:** mouse, keyboard, names for screen readers, contrast, months without money.
- **Again:** the tests of step 10 (cheques, payments, reminders, buyer's pages).
- **Not tested:** a real phone, WhatsApp's chat with yourself, a screen reader itself.

## Step 10: what's done
- **Cheque is the fourth way to pay,** in Record payment and in Record advance: number, bank and the date on it. It closes its
  bills as soon as it is recorded, also one dated next month. **Another cheque** keeps customer and bank for the next one.
- **In hand → Deposited → Cleared or Bounced,** one button and a day each. Not before the date on it, not after three months.
  **Take back** undoes a wrong tap, **Deposit again** is there after a bounce.
- **A bounce** asks for the reason, opens the bills again (also TDS and discount that came with it) and makes a follow-up for
  today. One line names the last day for a legal notice.
- **Cheques:** starts on "Due this week"; chips, search, the sum, the next step on every line. The number in the menu says how
  many can go to the bank today.
- **Elsewhere:** "Cheques not cleared" in Money to receive; **Cheque pending** on invoices, with a chip; the sum of Payments
  counts cheques only once they have cleared; the buyer's pages and the PDF name the cheques we have.
- **Warnings:** the same cheque again; a customer whose cheque bounced before.
- **Roles:** Owner and Accounts everything here. Sales and Supervisor nothing; Sales aren't told about a bounce.
- **For step 11:** a cheque that hasn't cleared is a payment with status `PENDING`: it counts on bills, but isn't money received.
  `notCleared()` and `toDepositCount()` in `src/features/cheques/queries.ts` have the sums for Home.
- **Database:** no change. No new package.
- **Demo data:** 4 cheques, one in each state, and the follow-up of the bounced one.
- **Checks passing (26-12-2026):** `npm run typecheck`, `npm run lint`, `npm test` (510 tests), `npm run build`.

## Step 10: tested (26-12-2026)
With a test browser on the production build, on this computer; outside addresses were blocked.
- **The whole way:** in hand, deposited, cleared; bounced; deposited again and cleared. Every step was taken back and compared
  with the state before: bills, advances, cheque and follow-ups were the same. After every round all amounts were added up again.
- **With** one bill, two bills, more than the bills, no bill, TDS, a discount, and as an advance on an order that an invoice then
  used.
- **Meanwhile:** the bill was paid otherwise and the cheque deposited again; an invoice cancelled with a cheque on it.
- **Refused, sent directly to the server:** wrong numbers, no bank, a date over a year ahead, a cheque too old by one day, deposited
  before its date, cleared before it was deposited, any day in the future, a bounce without a reason, a step on a cancelled one.
- **At the same moment:** cleared and bounced by two people (one counts, the other is told); two people taking back the same step;
  a triple tap on Bounced (one follow-up); bounced while its invoice is cancelled, and while a new invoice takes the advance.
- **Dates:** the last valid day and one day later; due in 7 and in 8 days. The end of a month is covered by unit tests.
- **The buyer's pages and the PDF** with a cheque in hand, deposited, cleared and bounced.
- **Sales and Supervisor:** no cheque in 15 pages or the data behind them; marking one as cleared refused.
- **Again:** the tests of step 9 (payments, reminders, buyer's page, ages, 5,000 bills) and of step 8 (invoices). The QR code was
  compared with a fresh one this time, not read back by a program.
- **Not tested:** a real phone.

## Step 9: what's done
- **Record payment** from Money to receive, a customer or an invoice: cash, UPI or bank transfer. The oldest bill is paid first,
  and the form shows at once which bills close. Own choice of bills, own amounts. Too much stays as an advance.
- **TDS and discount** close a bill without counting as money received. For a small shortfall the app asks what it is. Accounts
  must say why a discount was given; the list marks it.
- **Warnings that don't block:** same amount on the same day, same reference number, cash of ₹2,00,000 or more.
- **Receipts:** list with search and chips. A receipt is cancelled with a reason and recorded again, never changed. Which bills
  it pays can be changed. Free money goes on open bills with **Use it on bills**.
- **Money to receive:** total, overdue, by age of the bill, one line per customer with the longest overdue first, last payment,
  last reminder.
- **Reminder on WhatsApp**, English or Tamil, for what is overdue (otherwise for all that is open) or for one invoice. Own
  text in Settings → Messages. Leads to **Add follow-up** when a day was promised.
- **The buyer's page:** all open bills as they are today, with a PDF; works for 30 days after the last reminder. **How to pay**
  (QR code, UPI ID, bank details, copy buttons) is there and on the page of every invoice.
- **"Pay by UPI" button:** off until you switch it on in Settings → Bank & UPI. The ₹1 test link is there.
- **Customers:** what each one owes, chips With dues and Overdue, Payments tab. The quotation and order forms show open dues.
- **Roles:** Owner and Accounts everything here. Sales see only what a customer owes. Supervisor nothing.
- **Database:** one small migration, `20261225200000_upi_links` (one yes/no field). New package: `qrcode`.
- **Demo data:** 8 payments and 2 reminders.
- **Checks passing (25-12-2026):** `npm run typecheck`, `npm run lint`, `npm test` (487 tests), `npm run build`.

## Step 9: tested (25-12-2026)
With a test browser on the production build, on this computer; outside addresses were blocked, so no WhatsApp page and no UPI
app could open.
- **Payments:** full, part, two bills, own choice, too much, without a bill, TDS, discount; cancelled and recorded again; moved
  to another bill. After every round all amounts, receipt numbers and invoice numbers were added up again.
- **Refused, sent directly to the server:** more on a bill than is open, more on bills than came in, TDS without a bill, another
  customer's bill, a future date, zero, a negative amount, a cheque, the same bill twice.
- **At the same moment:** two payments for one bill (one is saved), a triple tap (one receipt), a payment while the invoice is
  being cancelled.
- **Invoices with money:** cancelled (the money is free again); with TDS on it (refused until the receipt is cancelled).
- **By age:** bills of 0, 30, 31, 60, 61, 90 and 91 days fall in the right group; all totals compared with the single bills. With
  5,000 open bills Money to receive answers in about 0.4 seconds.
- **Reminders:** overdue, one invoice, Tamil, amount changed meanwhile (not sent), invoice not given yet, no mobile number.
- **The buyer's page:** link older than 30 days, switched off, no UPI ID, no bank, above ₹1,00,000. The QR code was read back
  by a program and has the right UPI ID, name, amount and note.
- **Sales and Supervisor:** no payment on the pages or in the data behind them; recording, cancelling and reminding refused.
- **Again:** the step 8 tests (invoices from orders and directly, cancel, make again, advances, old dues, import, buyer's page,
  PDFs compared with the database) and all new screens in both languages as all four roles, with an automatic check that nothing
  sticks out of its box.
- **Migrations:** all of them run on an empty database, and the new one on the existing data.
- **Not tested:** a real UPI app, a real phone, a real WhatsApp message.

## Step 8: what's done
- **Invoice from an order:** everything that isn't billed yet, or a part. Rates, discounts and GST come from the order. More
  than ordered gives a warning. The order shows what is billed and what is open, for each item.
- **Invoice without an order**, for a small sale. CGST + SGST or IGST by the customer's state; "Bill of Supply" at 0%;
  "Invoice" while the company has no GSTIN.
- **Changeable until the buyer has it** (WhatsApp, print, PDF or **Mark as given**). After that only the owner can cancel it,
  with a reason; **Make again** opens a new one filled in. Numbers have no gaps; numbers and dates run in the same order.
- **Advance:** taken off by itself, the first invoice first. A cancelled invoice frees it, a cancelled receipt opens the invoice
  again. Money kept from a cancelled order goes to the customer's next invoice.
- **PDF and buyer's page:** marked copies (three, or two for job work), HSN summary, amount in words, both languages. The
  buyer's page shows what is paid and what is left.
- **Old dues:** bills from before the app, by hand or with the customer import (three new columns; undo cancels them again).
- **List:** Unpaid, Overdue, Paid, Cancelled, All, with the total to receive. Customer page: Invoices tab, To receive, Billed
  this year. A customer with unpaid bills can't be deleted.
- **Roles:** Owner everything. Accounts make, change and send. Sales see only what a customer still owes. Supervisor nothing.
- **For later modules:** `src/features/payments/settle.ts` works out paid and left; every change of money runs inside
  `moneyTransaction`. Payments (step 9) and cheques (step 10) must use both.
- **Database:** one small migration, `20261225160000_invoices`. No new package.
- **Demo data:** 12 invoices and 3 old bills.
- **Checks passing (25-12-2026):** `npm run typecheck`, `npm run lint`, `npm test` (446 tests), `npm run build`.

## Step 8: tested (25-12-2026)
With a test browser on the production build, on this computer; outside addresses were blocked, so no WhatsApp page could open.
- **From an order:** a part, the rest, more than ordered, rates still to be checked (refused), a cancelled order (refused), the
  same form twice, a form that was outdated.
- **Directly:** IGST, 0% GST, no GSTIN, no street, 1, 30 and 100 lines, wrong dates, wrong GST rate.
- **At the same moment:** 12 invoices saved together (no gap, no number twice); four invoices wanting the same advance (used once).
- **Money:** after every round the amounts, billed quantities, numbers and dates of all bills were added up again.
- **After giving:** a change is refused, also when sent directly to the server; customer and company changed afterwards, the
  invoice stayed the same.
- **Not allowed, sent directly to the server:** Accounts cancelling an invoice; Sales adding an old due; Sales and Supervisor
  saving an invoice, opening its PDF or marking it as given. All refused.
- **PDF:** number, amounts and words of 14 PDFs compared with the database; pages looked at with very long names, in Tamil,
  cancelled, IGST and 100 lines.
- **Old dues:** by hand and from an Excel file with real date cells, "Dr", "Cr", a missing and a wrong date; undone, also with
  money already on one bill (that one stays).
- **Again:** orders (change, cancel, open again, advance), quotations (buyer's page, PDF, sending), message settings, import.
- **Migrations:** all three run on an empty database, and the new one on the existing data.
- **Not tested:** a real phone, a real WhatsApp message, a printout on paper. The change of the financial year on 1 April is
  covered by unit tests only.

## Step 7: what's done
- **Make order** on a sent or won quotation: only the delivery date is required. It copies the version the buyer has, wins the
  quotation and its enquiry, and closes the follow-ups. It says so when the quotation has expired or the GST is different now.
- **Order without a quotation:** same form as a quotation, with order date, delivery date, the buyer's PO number and a note
  for production. Can be changed until it is dispatched.
- **List:** the most urgent first; Open, Due this week, Late, Dispatched, Completed, Cancelled, All; search by number, name,
  mobile or PO number.
- **Steps:** Confirmed → In progress → Ready → Dispatched → Completed. One big button for the next one; Other step skips or
  goes back. Cancel (owner) needs a reason; Open again goes back to the step it was at.
- **Advance:** a receipt with its own number (`RCT-2627-0001`), several per order, never more than what is left. Cancelled
  only with a reason.
- **Rates to check:** the Supervisor sees no price. The app fills in the list rate; the owner sees the last rate of this
  customer next to it and confirms or changes it.
- **Customer:** Orders tab, New order, date of the last order. A customer with an open order can't be deleted.
- **Roles:** Owner everything. Sales make orders from quotations and see them. Accounts see them and record advances.
  Supervisor makes, changes and moves orders without prices.
- **For later modules:** `src/features/documents/save.ts` and `document-form.tsx` (saving and form shared with quotations),
  `src/features/payments/` (receipts; cheques and payments build on it). Bills must refuse an order while `ratesToCheck` is set.
- **Database:** one small migration, `20261225120000_orders_from_quotation`. No new package.
- **Checks passing (25-12-2026):** `npm run typecheck`, `npm run lint`, `npm test` (379 tests), `npm run build`.

## Step 7: tested (25-12-2026)
With a test browser on the production build, on this computer; outside addresses were blocked, so no WhatsApp page could open.
- **From a quotation:** sent, expired, won, version 2, a new version still being written; same amounts to the paisa; IGST that
  became CGST + SGST; no GSTIN; a double tap and two people at the same moment (one order each time).
- **After cancelling:** the quotation offers Make order again; the old order can't come back while the new one lives.
- **Supervisor:** 90 amounts and mobile numbers of the demo orders searched for in every page and the data behind it: none
  found. Prices put into a request by hand were ignored, for a new order and for a change.
- **Not allowed, sent directly to the server:** Accounts saving an order; Supervisor cancelling, confirming rates and
  recording an advance; Sales recording an advance and cancelling a receipt. All refused.
- **At the same moment:** the same step by two people (moved once), the same order changed by two (the second is told), the
  same advance four times (one receipt).
- **Again, because the form was rebuilt:** quotations (new, version 2, discard, sent, won, lost, open again, new customer, PDF),
  a follow-up marked as done, deleting and restoring a customer.
- **Migrations:** both run on an empty database, and the new one on the existing data.
- **Widths:** 360, 768 and 1024 px in both languages: nothing wider than the screen. 1280 px looked at in English.
- **Not tested:** a real phone. The Supervisor's saves were tried in English; their Tamil screens were looked at.

## Step 6: what's done
- **Quotation:** customer (or a new one, saved in the same step), items with quantity, rate, discount and GST, dates, note
  and terms. The total follows the typing. CGST + SGST or IGST by the customer's state; no GST without a GSTIN.
- **Rates:** a line starts with the rate of the Items list; the last rate given to this customer stands below it with **Use**.
- **Versions:** a sent quotation is changed as version 2, 3 …; the buyer keeps seeing the last one that was sent. A version
  that wasn't sent can be discarded.
- **Sending:** message in English or Tamil, ready to change, opens in WhatsApp with the link. Or "Mark as sent". The app
  plans the follow-ups (2 and 5 days, from Settings) and marks the enquiry as Quoted.
- **Buyer's page** `/p/…`: no login, newest sent version, PDF, Call, WhatsApp; says when the price has expired. Counts how
  often the buyer opened it (not your own visits). **Switch off link** stops it at once.
- **PDF:** A4, English or Tamil, with logo, GST per rate, bank details and page numbers. Kept in `storage/pdf/`.
- **Won, Lost, Open again** take the enquiry and the follow-ups along. A draft that was never sent can be deleted.
- **Also new:** Settings → WhatsApp messages; Quotations tab on the customer; "Make quotation" on the enquiry.
- **Roles:** Owner and Sales make and send. Accounts look and open the PDF. Supervisor has no screen.
- **For later modules:** `src/features/documents/` (lines, tax, totals, pickers, A4 layout), `src/server/pdf/`,
  `src/server/public-links.ts`, `sendWhatsApp()` in `src/server/whatsapp/send.ts`.
- **New package:** `puppeteer-core`. It uses the Chrome installed on the computer. No database change.
- **Checks passing (25-12-2026):** `npm run typecheck`, `npm run lint`, `npm test` (346 tests), `npm run build`.

## Step 6: tested (25-12-2026)
Mostly with a test browser on the production build, on this computer.
- **Owner (English):** new, edit, send, version 2, discard, send version 2, switch the link off and on, won, lost, open
  again, delete a draft; yesterday's draft dated today; leaving a half-typed form.
- **Two people, same draft:** the second is told that it changed. Three sends at the same moment: follow-ups planned once.
- **Not allowed:** Accounts and Supervisor can't send, also when sent directly to the server; Supervisor gets no PDF.
- **Rare cases:** no GSTIN, no mobile, a deleted customer, a number that is already known, an expired link, a wrong link,
  another company, Chrome missing, Chrome stopped.
- **PDF:** 1, 30 and 100 lines, very long names, logo, both languages, looked at page by page. A new one takes 1 to 3
  seconds, a kept one 0.1.
- **Screens:** 360 px in both languages and 1280 px in English: nothing cut off or wider than the screen.
- **Not tested:** a real WhatsApp message, a real phone, and a link opened from outside this computer. Sales was only
  looked at in Tamil: every save was tried as the owner.

## Step 5: what's done
- **List:** Today, Overdue, Upcoming, Done, the first three with their count; a red line on Today leads to the overdue
  ones. Search by name, mobile or what to do. Call, WhatsApp and Done on every card; a table from 768 px.
- **Number in the menu:** your own follow-ups due today or overdue. It sits on the ☰ button too, for roles that don't
  have Follow-ups in the bottom bar. List and number refresh when you come back to the app or a new day starts.
- **Add:** from the list (search a customer or open enquiry), a customer or an enquiry. Ready words and quick days; the
  chosen day is written out with its weekday; today to one year ahead.
- **Done:** what happened is required (one tap is enough); a next follow-up is saved in the same step. **Not needed** asks
  for a reason. **Open again** undoes both. **Change** keeps the old day in the history.
- **With enquiries:** Won and Lost close the open follow-ups, Open again brings those back, handing an enquiry over takes
  them along, and deleting an enquiry or customer hides them until it is restored.
- **Customer and enquiry pages:** a Follow-ups tab. On an enquiry it is the first tab; History is the second.
- **Roles:** the owner sees everyone's and can pick a person; Sales and Accounts see their own, plus one line with name and
  date when a colleague has one on the same customer or enquiry. Accounts get nothing that belongs to an enquiry.
  Supervisor has no screen. Turning a login off says how many open follow-ups that person has.
- **For later modules:** `day-choice.tsx`, `quick-words.tsx`, `refresh-on-return.tsx` and `useUrlPanelFor` in
  `src/components/shared/`; `src/features/follow-ups/with-enquiry.ts` (quotations need the same in step 6).
- **Demo data:** 10 follow-ups: 3 today, 2 overdue, 3 upcoming, 2 done. No database change and no new package.
- **Checks passing (24-12-2026):** `npm run typecheck`, `npm run lint`, `npm test` (288 tests), `npm run build`.

## Step 5: tested in the browser (24-12-2026)
- **Owner (English, 360 px and desktop):** add, change, done with and without a next one, a double tap (one next
  follow-up), a day in the past or over a year ahead (refused), Not needed, Open again, person filter, search, activity
  log; Won, Lost and Open again on enquiries with one and two follow-ups; hand over; delete and restore.
- **Sales (Tamil, 360 px):** only their own; a colleague's follow-up is "not found", also when sent directly to the server.
- **Accounts, Supervisor:** no enquiry data in the pages or behind them; every refused save tried directly as well.
- **At the same moment:** four requests closing the same follow-up: one wins, the others are told to look again.
- **Coming back to the app:** after 45 seconds, on a new day, and without a connection; half-typed text stayed each time.
  Tried by moving the browser's clock, not by leaving a phone overnight.
- **Enquiries again:** add, edit, every status, History, delete, restore, and the way back to the same list.
- **Widths:** 360, 768, 1024 and 1280 px in both languages, also with very long names and texts.
- Fixed on the way: after a first refused save, the next follow-up went to the owner instead of the same person; giving
  your own follow-up away ended on "not found"; the Tamil table was wider than a tablet.

## Step 4: what's done
- **Quick add:** a panel over the list with name, mobile, what they want and source. Only name and source are required;
  the source starts on the one used last. It has its own address (`/enquiries?add=1`), so Back closes it.
- **Same number:** a customer's number links the enquiry to them, or to "Someone else"; with two customers on one number
  you must pick. An open enquiry from that number gives a warning, not a block. The owner can restore a deleted customer.
- **List:** New first, then Quoted, Won, Lost; search by name, mobile, what they want or customer; chips incl. Mine and
  Deleted (owner). A New enquiry of 2 days or more shows "Waiting 4 days" in red. "No mobile" badge.
- **Status:** Quoted, Won, Lost (a reason is required), Open again, Back to New. All of it in the history.
- **Add as customer:** the customer form filled in; saving creates and links in one step. Or "Use this customer".
- **Customer page:** Enquiries tab with "New enquiry". Phones and tablets show Customers | Enquiries tabs.
- **Roles:** Owner and Sales. Accounts and Supervisor have no screen, no tab and no data. Delete / restore: owner only.
- **For later modules:** `bottom-panel.tsx`, `use-url-panel.ts` (a panel with its own address), `choice-buttons.tsx` and
  `contact-buttons.tsx` in `src/components/shared/`.
- **Demo data:** 10 enquiries, all statuses and sources. No database change was needed.
- **Checks passing (24-12-2026):** `npm run typecheck`, `npm run lint`, `npm test` (265 tests), `npm run build`.

## Step 4: tested in the browser (24-12-2026)
- **Sales (Tamil, 360 px):** quick add with a new number, a customer's number and the number of an open enquiry; every
  status change; Lost without a reason (refused); Add as customer with a double tap (one customer); Use this customer.
- **Owner (English, desktop and 360 px):** a number shared by two customers, a deleted customer's number, edit, hand over,
  unlink, delete, restore, search, Mine, activity log; an enquiry someone else changed meanwhile.
- **Accounts, Supervisor:** no enquiry data in any page or in the data behind it; every save refused, also when sent
  directly to the server.
- **Customers form again:** add, duplicate warning, edit, delete.
- **Widths:** the new screens at 360, 768 and 1024 px in both languages, also with very long names.
- Fixed on the way, new in step 4: "Add as customer" for a second enquiry still showed the first one's name and could
  link the wrong customer; the Tamil Lost button was wider than its box.
- Fixed on the way, from earlier steps: dates of things done between midnight and 5:30 AM showed the day before; long
  names on the customers list ran into the Call button; a very long name made a page wider than the phone; the Close
  button of the phone menu had an English label in Tamil.

## Step 3: what's done
- **List:** A–Z, 20 per page; search by name, HSN or category; chips for the most-used categories, No HSN and Deleted
  (owner). Each item shows rate per unit, GST and HSN, and an amber "No HSN" badge. Cards on phones, a table from 768 px.
- **Add / edit:** name, unit and GST rate are required, and the GST rate must be picked. HSN / SAC, category (both with
  suggestions), rate before GST and description are optional. A hint appears when the GST rate doesn't fit the ₹2,500
  rule for garments; it never blocks. History with old → new rates is below the form.
- **Same name is refused** (capitals and extra spaces don't count), with "Open X". For a deleted item's name the owner
  is offered "Restore X" or "Add as a new item".
- **Unit is locked** once the item is used in a document. Delete and restore are owner only; a restore is refused while
  another item has the name.
- **Roles:** Owner everything; Sales add and edit; Accounts view; the Supervisor sees items **without rates**, and the
  server doesn't send them.
- **Excel import (owner):** same steps as customers. "Update items I already have" replaces rates and shows old → new
  first; **Download my items** gives the filled-in sheet for a price change; undo puts old rates back unless changed since.
- **Shared import code:** both imports now run on `src/features/imports/`. A new list needs an `ImportModule`
  (`src/features/items/import-module.ts` is the example), its texts under `imports.<TYPE>`, and thin pages.
- **Demo data:** 20 items. Practice file with deliberate mistakes: `prisma/seed/files/sample-items.xlsx`.
- No database change was needed.
- **Checks passing (23-12-2026):** `npm run typecheck`, `npm run lint`, `npm test` (241 tests), `npm run build`.

## Step 3: tested in the browser (23-12-2026)
- **Owner:** add, edit, same name, garment hint, delete, restore, refused restore, locked unit (also with a tampered
  form); the practice file with and without "Update"; an undo where one item was already in use and one rate had changed
  since (both stayed); Download my items uploaded unchanged (nothing to import).
- **Supervisor:** no rate in the page or in the data behind it; add, edit, import and downloads refused.
- **Sales, Accounts:** only what their role allows, also by typing the address.
- **Customers import again:** the sample file gives the same result as before, undo included.
- **5,000 rows** (production build, this computer): checked in under 1 second; 4,900 items added in 4 seconds, or 4,900
  rates replaced in 8; undone in 4 and 7. The dev server takes about 20 seconds.
- Fixed on the way: Tamil Previous / Next buttons made lists wider than the phone (Customers too); Excel percent cells
  were shown as 0.05 instead of 5%; "1 item stays, because they are…" in both languages.

## Step 2: what's done
- **List:** A–Z, 20 per page; search by name, contact person, city, GSTIN or any part of a mobile number; tag chips;
  Deleted chip (owner); call and WhatsApp in one tap. Cards on phones, a table from 768 px.
- **Add / edit:** only the business name is required; the GSTIN fills the state; up to 5 tags with suggestions.
  "Is this the same customer?" appears for a mobile or GSTIN already in use: open them, or save anyway; the owner
  can restore a deleted match from there.
- **Customer page:** details, credit terms, tags, notes, and a History tab. The other tabs show "Soon".
- **Delete / restore (owner):** deleting only hides; history stays.
- **Roles:** Owner everything; Sales add and edit, credit terms read-only; Accounts change credit terms only;
  Supervisor has no Customers screen. All checked on the server.
- **Excel import (owner):** template in the chosen language, .xlsx / .xls / .csv up to 2 MB and 5,000 rows, columns
  matched automatically (our template, Tally, Busy, home-made lists), a check before anything is saved, problem rows
  as an Excel file to fix and upload again, result page, past imports, undo.
- **For later modules:** shared search bar, filter chips, link tabs and state picker are in `src/components/shared/`.
- **Demo data:** 15 customers. Practice file with deliberate mistakes: `prisma/seed/files/sample-customers.xlsx`.
- No database change was needed.
- **Checks passing (22-12-2026):** `npm run typecheck`, `npm run lint`, `npm test` (140 tests), `npm run build`.

## Step 2: tested in the browser (22-12-2026)
- **Owner:** search, chips, add, duplicate warning (on leaving the field, on save, Enter doesn't skip it), edit,
  delete, restore; import of the sample file with "Update existing", undo (filled fields went back to empty), the
  problem file uploaded again, expired upload, wrong or empty files, 5,001 rows refused.
- **5,000 rows** (dev server): checked in about 1 second, imported in 11, undone in 4. A double click imports once.
- **Sales, Accounts:** values slipped into the form for fields they may not change were ignored.
- **Supervisor:** every customer address shows "no access" and no data; the template download is refused.
- Fixed on the way: long Tamil buttons and chip rows made pages wider than the phone; link buttons had no border.

## Step 1: what's done
- **Project:** Next.js 16.5 (App Router, Turbopack, Cache Components), React 19.3, TypeScript 5.9, Tailwind 4.3,
  shadcn/ui (base-nova on Base UI), next-intl 4 (English + Tamil, language kept in a cookie and on the user),
  Prisma 7.10 with the MariaDB adapter, zod 4, iron-session 9, bcryptjs, Vitest.
- **Database:** full Phase 1 schema (25 tables) in `prisma/schema.prisma`; first migration
  `prisma/migrations/20261216000000_init`, applied to the local `pettagam` database (MariaDB 10.11, utf8mb4).
  `pettagam_shadow` is the scratch database `npm run db:migrate` needs.
- **Foundations:** company-scoped database client; role permissions; activity log written in the same
  transaction as each change; document numbering (`QT-2627-0001`, restarts every 1 April, editable next number,
  locked against clashes); helpers for GST (per-line rounding, CGST/SGST vs IGST), money, dates (India time,
  financial year), phone numbers, GSTIN checksum, form validation.
- **App shell:** top bar with company name and EN / தமிழ் switch; sidebar from 1024 px (collapsible, remembered);
  bottom bar on phones with 5 short labels per role plus a full menu; modules not built yet show "Soon".
- **Auth:** login with mobile number or email; the app opens in the person's saved language; 30-day sessions;
  logout; change password (forced after a temporary password); rate limit (5 wrong tries per login or 20 per IP
  in 15 minutes); deactivating a user or resetting their password logs them out everywhere at once. Login and
  logout load a fresh page, so nothing of the previous person stays in the browser, Back button included.
- **Settings (owner):** company details (GSTIN fills the state), logo upload (PNG/JPG/WebP up to 1 MB, checked by
  content), bank & UPI, numbers & terms (prefixes, next numbers for this financial year, credit days, quotation
  validity, follow-up days, PDF language, round-off, terms), each with a history of changes.
- **Staff & logins (owner):** list, add (temporary password + WhatsApp share text in the person's language),
  edit, reset password, turn login off / on, history. Safeguards: you can't change your own role or turn off your
  own login, and there is always at least one active owner.
- **Activity log screen (owner):** filter by person, type and dates; 20 per page; field-by-field changes.
- **Scripts:** `npm run seed` / `seed:reset` (demo company only), `npm run company:create`.
- **Checks passed (17-12-2026):** `npm run typecheck`, `npm run lint`, `npm test` (80 tests), `npm run build`.

## Step 1: tested in the browser (17-12-2026)
- **Owner, desktop and 360 px:** company details (a GSTIN from another state changes the state; a wrong PIN code
  keeps what was typed and focuses the field), logo upload and remove (a renamed non-image file is refused),
  bank & UPI checks, numbers & terms (the same prefix twice is refused, a new next number is saved), add staff
  (errors, a number already used, WhatsApp text in Tamil), change role, reset password, turn login off and on,
  activity log with filters and the "nothing matches" state.
- **Sales (a new login, Tamil):** must change the temporary password first; errors in Tamil; only Sales menus;
  Settings, Staff and Activity log show "no access" and no data.
- **Accounts (English) and Supervisor (Tamil):** each opens in their own saved language, even from a login page in
  the other language; menus match the role.
- **Language switch:** changes the open screen and the screens visited before it.
- **Login limit:** after 5 wrong passwords the 6th try is refused for 15 minutes.

## Step 1: fixed during testing
- Signed-in screens raised a development error about reading the clock during the session check.
- Drop-downs and choices (state, role, language) went back to their old value after a save.
- A clash of prefixes marked only one of the two fields; terms typed on phones or Windows logged a false
  "changed" entry on every save (line endings).
- Next.js keeps up to 3 visited screens alive in the background. That caused repeated field ids, success messages
  shown twice, a temporary password still on screen after leaving, and the previous person's screens after a
  logout. Fixed with unique ids, one message per save, `<ResetOnHide>`, and full page loads at login and logout.
- A first login replaced the person's saved language with the login page's language; now the saved one wins.
- Phone layout: Tamil labels overflowed the bottom bar (short labels now), the staff list scrolled sideways, the
  activity filters cut off "Everyone". The Tamil "Active" badge was still in English.
- `<html lang>` now follows the chosen language, for screen readers.

## Next
Phase 1 is complete. After it comes the UI polish pass (the fourth prompt in the spec), when you ask for it.

Before the first real customer:
- Try the app on a phone (README, "On your Android phone, over USB"), and rent the server (README, "On a server").
- Send yourself one summary from your phone, to see that WhatsApp opens the chat with yourself.
- Before you rely on the three months, the legal notice or the clearing times of cheques, have your bank, lawyer and accountant confirm
  `plans/10-cheques.md` §5.
- Before the first real reminder, try the QR code and the ₹1 link with your own UPI ID in two or three UPI apps (Settings → Bank & UPI).
- Before the first real invoice, have your accountant confirm the points in `plans/08-invoices.md` §5.

## Known issues / notes
- Without internet the app shows nothing, not even the last list: customers and amounts are never kept on the phone (`plans/12` Q1).
- A chosen file (logo, Excel) may have to be chosen again after a save without internet.
- A backup that fails doesn't tell anybody by itself. Look at `~/pettagam/backup.log` once a month.
- One company alone can't be brought back from a backup: restore sets back all of them.
- On a computer or phone with an open app, a new version arrives at the next tap. A form that the new version doesn't know any more
  can't be saved; it says so, and the text can be copied.
- In `npm run dev` only: when someone who must change their password opens an app screen, the terminal prints
  "Could not validate `instant` … NEXT_REDIRECT". The redirect works; it is a development check.
- Every screen sends the whole text file of its language to the browser (Tamil: 28 KB, about 6 KB compressed).
  Fine for now; split it per screen if it grows a lot.
- When the database is down, login waits about 10 seconds (the connection pool's limit) before showing the
  error screen.
- Tamil wording should be checked by a native speaker before the first client demo.
- npm 11.21 asks before running install scripts of 5 packages (Prisma engines, esbuild, swc, parcel watcher).
  They were not approved; everything used so far works without them.
- Links in WhatsApp messages start with `APP_URL` from `.env`. It is `localhost` now, so they open only on this computer.
- A wrong or switched-off link shows "This link doesn't work any more", but the answer has status 200, not 404. That is how
  this version of Next.js works; the page is marked "noindex", so Google doesn't list it.
- PDFs of deleted quotations stay in `storage/pdf/`. Emptying that folder does no harm: they are made again when needed.
- `npm run seed` adds the company, four logins, 15 customers, 20 items, 10 enquiries, 10 follow-ups, 12 quotations
  (with the follow-ups the app plans for them), 8 orders with 3 advances, 12 invoices, 3 old bills, 8 payments, 4 cheques, 2 reminders and
  10 older bills that are paid. The days count from the day you load it, so run `npm run seed:reset` before a demo.
- The demo items' HSN codes and GST rates come from public tax guides, not from an official notification. Have an
  accountant confirm them, and the ₹2,500 garment rule, before real bills.
- Two people saving the same new item name in the same second could both succeed; the check has no database lock.
- The demo customers' numbers are made up. To try WhatsApp for real, put your own number in `.env` as
  `DEMO_WHATSAPP_NUMBER` and run `npm run seed:reset`.
- A customer with an open order, an unpaid bill or a cheque that hasn't cleared can't be deleted.
- The daily summary isn't sent by itself. Somebody taps the button; that would need the WhatsApp API.
- The first steps don't come back after **Hide**.
- The app can't see whether a buyer paid by UPI or bank. Somebody records the payment when it arrives.
- The app can't see whether a cheque cleared. Somebody marks it when the money is in the account.
- Money given back to a customer has no entry of its own: cancel the receipt with that reason.
- The app can't make e-invoices (IRN), work out GST on advances, or make bills for the composition scheme.
- Three copies printed in one go carry the invoice number but no page numbers: Chrome can't start at 1 again for each copy.
- The owner can confirm rates while an item still stands at ₹0.00; the app warns but doesn't block, for free samples.
- `npm audit` lists 4 high warnings, for `effect` and `mysql2`. Both come with Prisma's command-line tool, not with our code. Look
  again at the next Prisma update; `npm audit fix --force` would change the Prisma version, so don't run it blindly.
- `npm run dev` and `npm start` use port 3000. If another program has it (a Remotion studio or render does), use
  `npm run dev -- -p 3100`.
- Uploaded import files wait in `storage/imports/` for up to 24 hours; older ones are removed at the next upload.
