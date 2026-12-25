# Step 7: Orders (plan)

> Status: **approved with all defaults and built, 25-12-2026.** Written 25-12-2026 against `PROJECT_SPEC.md` §3.2, §5 and §6.8, and `PHASE1_PLAN.md`
> (§3 defaults 1, 5, 9 and 12, §6 screens and badge colours, §7 roles, §8 step 7). What was decided
> while building is at the end.

## What you'll be able to do
Turn a quotation into an order when the buyer says yes, or write an order directly. Give it a delivery date, move it from
Confirmed to Completed, and see at a glance which orders are late or due this week. Record the advance as a real receipt with
its own number. The Supervisor gets their own screen: what to make, how much and by when, without any prices.

---

## 1. Questions (I need your answer)

**Q1. The Supervisor may make orders but sees no prices (both approved). Which rate does such an order get?**
→ *My default:* **the rate from your Items list, and the order is marked "Rates to check".** The Supervisor doesn't see
that a rate was filled in. The owner sees the mark, opens the order, finds the last rate of this customer next to each item,
and confirms or changes it. Bills (step 8) can't be made from the order until then. An item without a rate in the list gets
the last rate of this customer; without that it stays at ₹0.00 until the owner fills it in.
Alternative: the Supervisor can't make orders, only change dates, quantities and the status of existing ones.

**Q2. When is an order "Completed"?**
The steps are Confirmed → In progress → Ready → Dispatched → Completed. The spec doesn't say what the last one means.
→ *My default:* **you tap it yourself, when the goods have arrived and nothing is left to do.** Payment has nothing to do with
it: what the buyer still owes is followed on the Money screen (step 9).
Alternative: the app completes an order by itself once it is dispatched, fully billed and fully paid. That can only work from
step 9 on.

**Q3. Must every order have a delivery date?**
Without a date an order can never show as late, so it is easily forgotten.
→ *My default:* **yes.** It takes one tap (1 week · 2 weeks · 1 month · another day) and can be changed any time; the history
keeps the old date.
Alternative: it may stay empty, and the order shows an amber "No delivery date".

**Q4. An order with an advance is cancelled. What happens to the money?**
Approved: an advance that is left over goes against the customer's next bill. Giving money back isn't in the spec.
→ *My default:* **it stays with the customer for the next bill,** and the app says so when you cancel. If you give it back, the
owner or Accounts cancels the receipt with the reason "Money given back". The receipt stays in the list, crossed out, but no
longer counts.
Alternative: a proper refund entry with its own date and mode. That is an addition to the spec and belongs in step 9.

---

## 2. Defaults I'll use unless you say otherwise

**From a quotation**
1. **Make order** becomes the main button on a sent quotation. It asks for the delivery date, the buyer's PO number (optional)
   and a note for production (optional). Saving makes the order, marks the quotation and its enquiry as Won and closes its
   follow-ups, all in one step, as approved.
2. **Won** stays as a second button, for "yes, but the order comes later". A won quotation keeps the **Make order** button.
3. **The order copies the version the buyer has:** items, quantities, rates, discounts and GST. An expired quotation works too,
   with a line saying that it expired. If version 2 is still a draft, send or discard it first.
4. **CGST + SGST or IGST is worked out again** if the customer's state or your GSTIN changed since; the app then says so.
5. **The quotation's note is not copied.** It is written for the buyer and may contain prices, and the Supervisor would see it.
6. **One quotation, one order.** Two people tapping at the same moment still make only one. "Open again" on the quotation is
   refused while its order is alive.

**The order form**
7. **It's the quotation form** without validity, terms and sending: customer, items with quantity, rate, discount and GST, and
   the total. New: order date, delivery date, buyer's PO number, and a note for production. The same hints appear: last rate with
   **Use**, and garments above ₹2,500.
8. **No drafts.** A saved order is Confirmed and has its number (`SO-2627-0001`).
9. **Changing an order** is possible until it is dispatched. The customer can only be changed while the order is Confirmed,
   wasn't made from a quotation and has no advance.
10. **When the Supervisor changes an order,** the rates stay as they are and the total follows the new quantity. Items they add
    get the list rate, and the order is marked "Rates to check" (Q1).
11. **Rates given in a direct order count as "last rate"**, like those of a sent quotation, but not while they are unchecked.
12. **Sizes** go into the description of a line (`S-100 M-200 L-200`), as approved.

**Status**
13. **One main button for the next step.** Under **Other step** you can skip one (a small unit goes from Confirmed straight to
    Dispatched) or go back. Every change is in the history with name and time.
14. **Late** (red) means that the delivery date has passed and the order isn't dispatched yet. On the day itself it isn't late.
15. **"Due this week"** means the next 7 days including today, as approved.
16. **The status is for the whole order.** Sending part of the goods comes in Phase 2 (challans); billing a part comes in step 8.
17. **Cancel** needs a reason. Only the owner can cancel an order or open a cancelled one again. Orders are never deleted.
18. **After a cancelled order** its quotation stays Won and offers **Make order** again. Or you open the quotation again and mark
    it as lost.

**Advance**
19. **Record advance** asks for amount (quick: 25% · 50% · full), date, mode, reference number and note. It gets a receipt number
    (`RCT-2627-0001`). An order can have several.
20. **Cash, UPI and bank transfer for now.** Cheques join in step 10, together with depositing and bouncing.
21. **Not more than the order still has open.** Money beyond that is a normal payment (step 9). The date can't be in the future.
22. **A receipt isn't changed or deleted, only cancelled** with a reason, by the owner or Accounts, as approved for payments.
23. **The order shows** total, advance received and what is left. When a bill is made from the order, the advance counts against
    it by itself (step 8).

**Who sees and does what** (as approved)

| | Owner | Sales | Accounts | Supervisor |
|---|---|---|---|---|
| Make an order from a quotation | ✓ | ✓ | – | – |
| Make an order directly, change it, move its status | ✓ | – | – | ✓, without prices |
| Check rates, cancel, open again | ✓ | – | – | – |
| See orders | ✓ | ✓ | ✓ | without prices |
| Advance | record, cancel | sees the amount | record, cancel | – |

24. **So Sales can't enter an order without a quotation,** and can't change one afterwards. If your sales staff also take repeat
    orders on the phone, tell me; then they may make orders directly too.
25. **"Without prices" is meant strictly.** No rate, total, discount or advance reaches the Supervisor's phone, also not in the
    history or in the data behind the page. They see the customer's name and city, no mobile number. They pick from existing
    customers and items and can't add new ones.
26. **A customer with an open order can't be deleted.** This was planned from step 8, but it is needed as soon as orders exist.

---

## 3. Screens

| Route | Who | What's on it |
|---|---|---|
| `/orders` | all | number, customer, delivery date (red when late), amount, status. Starts on **Open**, the most urgent first. Chips: Open · Due this week · Late · Dispatched · Completed · Cancelled · All, and for the owner "Rates to check" when there are any. Search by number, customer or PO number. 20 per page; cards on phones, a table from 768 px |
| `/orders/new`, `/orders/[id]/edit` | Owner, Supervisor | the form (defaults 7 to 12), with the total at the bottom of the screen; for the Supervisor only items and quantities |
| `/orders/[id]` | all | the five steps with the present one marked, the next step as main button, delivery date, items, note, total, advance and receipts, a link to the quotation, Call and WhatsApp, history |
| `/quotes/[id]` | as before | **Make order**; afterwards "Order SO-2627-0003 · In progress" with a link |
| `/customers/[id]` | Owner, Sales, Accounts | the **Orders** tab ("Soon" until now), **New order** (owner), and the date of the last order at the top |
| `/activity` | Owner | orders and receipts join the log |

**Orders** gets ready in the menu and in the bottom bar (Owner, Sales, Supervisor). Accounts find it under ☰.

**Badges, as approved:** Confirmed, In progress and Ready amber; Dispatched and Completed green; Late red; Cancelled grey.
"Rates to check" amber.

## 4. Technical choices
- **One small database change**, the first since step 1:
  - The database allows only one order per quotation, forever. A quotation whose order was cancelled could never become an order
    again. The rule moves into the code as "one order that isn't cancelled"; the quotation is locked while an order is made.
  - One new yes/no column on orders for "Rates to check".
  - Nothing can get lost: there are no orders in the database yet. `npm run db:deploy` applies the change on other computers.
- **Advances use the payments table from step 1.** Step 9 adds the other payments to it; nothing has to be moved.
- **Totals, rounding and GST** come from the same tested code as quotations, worked out again on the server before saving.
- **Two people changing the same order:** the second one to save is told that it changed meanwhile.
- **Parts of the quotation form move to `src/features/documents/`**, so orders and later invoices share them. Quotations are
  touched by this, so I'll test them again.
- **No new package.**

## 5. Files

```
prisma/schema.prisma, prisma/migrations/…_orders/               the change above
src/app/(app)/orders/
  page.tsx  new/page.tsx  [id]/page.tsx  [id]/edit/page.tsx     each with loading.tsx
src/features/orders/
  schemas.ts (+ test)       form rules
  status.ts (+ test)        the steps, which may follow which, late, due this week, open
  list-url.ts (+ test)      search, view and page in the address
  queries.ts                list, detail, a customer's orders; the Supervisor's version never reads a price
  start.ts                  what the form starts from: empty, saved, or a quotation
  actions.ts                save, make from a quotation, status, rates checked, cancel, open again
  with-quotation.ts         finds, locks and wins the quotation the order comes from
  components/               form, list, badge, status steps, make-order panel, cancel
src/features/payments/
  schemas.ts (+ test)       amount, date, mode, reference
  advance.ts (+ test)       how much is still open, 25% / 50% / full
  actions.ts                record an advance, cancel a receipt
  components/               advance box and panel on the order
src/features/documents/     pickers for orders too, without prices when the role may not see them; the shared form parts
src/features/quotations/    Make order button and link; Won, Open again and the last rate know about orders
src/features/customers/     Orders tab, last order date, no deleting with an open order
src/features/activity/      orders, receipts; a history without amounts for the Supervisor
src/lib/permissions.ts      new: orders.checkRates and orders.cancel, both only the owner
src/server/activity-log.ts  new types: order, payment
src/components/layout/      Orders: ready
messages/en.json, ta.json   orders.*, payments.*
prisma/seed/data/orders.ts, prisma/seed/orders.ts               demo orders
```

## 6. Demo data
8 orders, as the spec asks, with delivery dates counted from today: one late, two due this week, one later, one dispatched, one
completed, one cancelled, and one made by the Supervisor with rates to check. Two come from the won quotations of Sakthi Sports
Wear and Chennai Fashion Hub. Three have an advance (cash, UPI and bank transfer).

## 7. Checks before I hand it over
`npm run typecheck`, `npm run lint`, `npm test` and `npm run build`; then a click-through at 360 px and on desktop as all four
roles, in English and Tamil. This time I'll also save as Sales, Accounts and Supervisor, not only look at their screens:
- **from a quotation:** sent, expired, won, version 2, a draft of version 2, with and without an enquiry; the amounts are equal
  to the quotation; a double tap and two people at the same moment (one order);
- **directly:** new and changed, CGST + SGST and IGST, no GSTIN, a refused save keeps every line;
- **status:** every step, skipping, going back, late on the right day, cancel, open again, and making a second order after a
  cancelled one;
- **advance:** quick amounts, more than the open amount (refused), two at the same moment, a cancelled receipt, numbers without
  gaps;
- **the Supervisor:** I search the pages and the data behind them for every price of the order, and send refused requests
  directly to the server;
- **rates to check:** made by the Supervisor, changed by them, checked by the owner; the last rate before and after;
- **the database change** on the present data and on an empty database;
- **again:** quotations (new, version 2, won, lost, open again), deleting and restoring a customer, the follow-ups of a won
  quotation.

Outside addresses are blocked in the test browser from the start, so no WhatsApp page can open. Then PROGRESS.md, README and
`npm run seed:reset`.

## 8. Not in this step
Bills from an order (step 8), all other payments and "Money to receive" (step 9), cheques (step 10), "Open orders" and "Orders
due this week" on Home (step 11). Production stages with photos, late-order alerts, challans and partial dispatch, a status link
for the buyer, and the credit-limit warning are Phase 2 in the spec. Not in the spec, so not planned: a PDF or WhatsApp message to
confirm an order, and a printed receipt for an advance. Tell me if you need one of these; steps 8 and 9 are good places for them.

## 9. Decided while building
- **Only an order that isn't dispatched can be cancelled.** A dispatched one is moved back a step first.
- **Open again returns to the step the order was at**, not always to Confirmed.
- **An order made smaller than its advance is allowed.** The app shows how much the advance is over; it stays for the next bill.
- **Accounts and Sales see a line** that the rates still have to be checked, so they don't promise a total. The Supervisor
  sees nothing about it.
- **An item at ₹0.00 gives a warning, not a block**, when the owner confirms the rates: free samples exist.
- **The owner saving the order confirms its rates too**; the form says so.
- **Quantity and rate are separate lines in the history**, so the Supervisor's history can leave out the rates.
- **A cancelled order that never had an advance shows no advance box.**
