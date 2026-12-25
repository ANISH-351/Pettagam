# Step 9: Payments & Money to receive (plan)

> Status: **approved with all defaults and built, 25-12-2026.** Written 25-12-2026 against `PROJECT_SPEC.md` §3.4, §5 and §6.10, and `PHASE1_PLAN.md`
> (§3 Q3, Q4 and defaults 1, 2, 10 and 12, §6 screens, §7 roles, §8 step 9). What was decided
> while building is at the end.

## What you'll be able to do
Record a payment in a few taps and see at once which bills it closes. Open **Money to receive** and see who owes how much and
since when, the most overdue first. Send a reminder on WhatsApp with one tap; the buyer opens a page with the open bills, a QR
code and your bank details.

---

## 1. Questions (I need your answer)

**Q1. The "Pay by UPI" button doesn't work with every UPI ID. When should buyers see it?**
We approved a button that opens the buyer's UPI app. NPCI, which runs UPI, says in its
[circular of 18-09-2026](https://www.npci.org.in/uploads/UPI_Consolidated_Circular_f9c023a0ef.pdf) (point 7.9) that such links
may not be used to pay a person's UPI ID, nor for shops and other offline businesses that aren't "verified merchants" (one way to
become one is ₹50 crore turnover). For most small units the buyer would tap the button and probably get an error.
→ *My default:* **the button is off until you switch it on** in Settings → Bank & UPI ("My UPI ID accepts payment links").
Next to it is a ₹1 test link, so you can try it on your own phone first. Every buyer sees the QR code, the UPI ID and the bank
details, each with a **Copy** button.
Alternative: always show the button, as first approved. Then expect that it fails for many buyers.

**Q2. What does a reminder ask for?**
A customer has ₹50,000 overdue and ₹90,000 that is due next month.
→ *My default:* **only what is overdue.** When nothing is overdue, it asks for everything that is open and names the next due
date. The buyer's page shows both amounts.
Alternative: always everything that is open.

**Q3. May Accounts close a bill with a discount?**
Approved: "Less TDS" and "Less discount" close a bill without counting as money received. A discount is your money, though.
Somebody could take ₹50,000 in cash and write down ₹45,000 and a ₹5,000 discount.
→ *My default:* **yes, but it needs a note,** and the payment gets a "Discount" mark in the list, so you see it at a glance.
Alternative: only the owner can give a discount; Accounts can only enter TDS.

**Q4. A customer owes ₹1,00,000, and you hold ₹20,000 as advance for another open order. What is "to receive"?**
→ *My default:* **₹1,00,000, and "Advance with you ₹20,000" stands beside it.** The advance belongs to goods that aren't billed
yet, so it doesn't make the open bills smaller.
Alternative: ₹80,000.

---

## 2. Defaults I'll use unless you say otherwise

**Recording a payment**
1. **Record payment** is on Money to receive, on the customer and on the invoice. It asks for customer, amount, how it was paid
   and the date. Reference number and note are optional. The receipt gets its number (`RCT-2627-0004`), like an advance.
2. **Cash, UPI and bank transfer for now.** Cheques join in step 10, as approved.
3. **The oldest bill is paid first,** by bill date, and you see it while typing: "INV-2627-0002 closed, INV-2627-0009 ₹12,000 left".
   Tick other bills or change the amounts if the buyer says so. Coming from an invoice, that one is first.
4. **A bit too little:** when the amount doesn't close the chosen bills, one line asks what the rest is: **still open** (the
   default), **TDS** or **discount**. Both also stand under "More details", as approved.
5. **Too much, or no bill at all:** the rest stays with the customer as an advance and is taken off the next invoice by itself.
6. **The date** can be up to a year back, but not in the future.
7. **Already entered?** The same customer with the same amount on the same day, or the same reference number, gives a warning
   that names the first receipt. It doesn't block. A double tap makes one receipt.
8. **A receipt can't be changed, only cancelled** with a reason, as for advances. **Record again** then opens the form filled in.
   What can be changed is **which bills it pays**; the history keeps it.
9. **Money that is still free** (from a cancelled invoice or an old advance) can be put on open bills: **Use it on bills**. The
   advance of another open order stays with that order, as approved.
10. **An invoice whose receipt has TDS or a discount** can't be cancelled or changed before that receipt is cancelled, because
    both belong to that one bill. Plain money is freed by itself, as now.
11. **Large cash amounts:** the app warns, but doesn't block, when cash from one customer reaches ₹2,00,000 on one day or for one
    bill (see §5). This isn't in the spec; say no if you don't want it.

**Money to receive**
12. **At the top:** the total, how much of it is overdue, and a bar with 0–30, 31–60, 61–90 and more than 90 days. As approved,
    the days count from the **bill date**; "overdue" counts from the due date. Tap a part of the bar to see only those customers.
13. **One line per customer,** the longest overdue first: what they owe, how much is overdue and since when, the last payment,
    "Reminded 3 days ago", and the buttons **Remind** and **Record payment**. Chips: All · Overdue · Reminded. Search by name,
    mobile or city.
14. **"Cheques in hand"** joins in step 10, the cards on Home in step 11.

**Reminders**
15. **From the list or the customer:** one message for all bills it asks for (Q2). **From an invoice:** only that one.
16. **You see the text first** and can change it, in English or Tamil, as with an invoice. It is logged who reminded whom and
    when. Was the customer reminded today already, the app says so before you send again.
17. **An invoice the buyer doesn't have yet isn't in a reminder.** The screen says so and leads to it. Old bills are included.
18. **The app can't see whether the buyer paid.** You record it when the money arrives. The page offers the buyer "Tell us that
    you paid", which opens WhatsApp to you.
19. **Promised for Friday?** The panel leads to **Add follow-up**, with "Ask about payment" filled in.

**The buyer's page**
20. **For a reminder** it shows all open bills with number, date, due date and what is left, the total, the last payment you
    received, how to pay, and a PDF. It always shows today's state. No login.
21. **This link works for 30 days** after the last reminder and can be switched off at once: whoever has it sees what the
    customer owes. Links of quotations and invoices stay as they are.
22. **How to pay** also comes to the page of an invoice: QR code with the amount, UPI ID, bank details. Somebody who reads the
    page on the phone they pay with can't scan it, so **Copy UPI ID** and **Copy amount** stand first on a phone.
23. **More than ₹1,00,000:** that is the usual limit for one UPI payment, says the
    [NPCI](https://www.npci.org.in/what-we-do/UPI/faqs); banks may set less. The bank details then come first, and the QR code
    leaves the amount for the buyer to type.
24. **Without a UPI ID** in Settings there is no QR code; without bank details no bank box. The owner sees a hint to fill them in.

**Where else it shows**
25. **Customers list:** what each one owes, red when overdue, and the chips **With dues** and **Overdue** (Owner, Sales, Accounts).
26. **New quotation, new order:** a line under the customer, "Owes ₹2,65,410, ₹86,400 of it is 105 days overdue". It warns only.

**Who sees and does what** (as approved)

| | Owner | Sales | Accounts | Supervisor |
|---|---|---|---|---|
| Money to receive, payments, reminders | ✓ | – | ✓ | – |
| Record and cancel a payment, choose its bills | ✓ | – | ✓ | – |
| Discount on a payment | ✓ | – | with a note (Q3) | – |
| What a customer owes in total | ✓ | ✓ | ✓ | – |

---

## 3. Screens

| Route | Who | What's on it |
|---|---|---|
| `/money` | Owner, Accounts | total, overdue, the bar by age, one line per customer, **Remind**, **Record payment** |
| `/payments` | Owner, Accounts | number, customer, amount, how, date, which bills. Chips: All · Cash · UPI · Bank · Advance left · Cancelled. Search by number, customer or reference. Above the list: how many, and the sum |
| `/payments/new` | Owner, Accounts | the form; for a customer (`?customer=…`), an invoice (`?invoice=…`) or a cancelled receipt (`?again=…`) |
| `/payments/[id]` | Owner, Accounts | the receipt, the bills it paid, what is left of it, **Choose bills**, Cancel, Record again, history |
| `/customers` | as before | what each customer owes, With dues, Overdue |
| `/customers/[id]` | as before | the **Payments** tab ("Soon" until now), **Record payment**, **Remind**, the link with its visits and **Switch off link** |
| `/invoices/[id]` | as before | **Record payment**, **Remind**; the receipts on it can be opened |
| `/settings/bank` | Owner | "My UPI ID accepts payment links" with the test link (Q1), and a preview of the QR code |
| `/settings/messages` | Owner | the reminder in English and Tamil joins the others |
| `/p/[token]` | anyone with the link | new: all open bills of a customer. The invoice page gets "How to pay" |

**Money** and **Payments** get ready in the menu; Money also in the bottom bar of Owner and Accounts.

**The first message texts** (the owner can change them):

> Hello {customer_name},
> A small reminder: {amount} is still open ({bills}). Due date: {due_date}.
> The bills and how to pay: {link}
> If you have paid already, please ignore this message.
> Thank you.
> {company_name}

> வணக்கம் {customer_name},
> ஒரு சின்ன நினைவூட்டல்: {amount} இன்னும் பாக்கி ({bills}). கட்ட வேண்டிய நாள்: {due_date}.
> Bill விவரமும் பணம் கட்டும் வழியும்: {link}
> ஏற்கனவே கட்டியிருந்தால் இந்த message-ஐ விட்டுவிடுங்கள்.
> நன்றி.
> {company_name}

`{bills}` becomes "INV-2627-0004" or "3 bills", `{due_date}` the oldest due date among them. The text fits bills that are late and
bills that aren't yet. `{upi_link}` can be used as well; it opens the same page at "How to pay", because WhatsApp doesn't make a
tappable link of a UPI address.

## 4. Technical choices
- **One small database change:** a yes/no for Q1 on the company. The tables for receipts, links and message texts exist since
  step 1. If you choose the alternative in Q1, there is none.
- **All money goes through `settle.ts`** and its lock, as built in step 8. New there: paying chosen bills, moving a receipt to
  other bills, and TDS and discount. These two never become an advance: only money you really received can.
- **The UPI address** is built as in NPCI's linking specification (version 1.6, a draft of 2017, the newest I could read): UPI ID,
  name, amount, INR and the bill number as note. The specification also wants a signature, which needs a key registered through
  your bank. Without it a UPI app should still pay, but may first warn that the source "could not be verified". One helper with
  tests, `src/lib/upi.ts`, builds it for the QR code, the button and the test link.
- **One new package, as approved in the phase plan:** `qrcode` 1.5, which draws the QR code on the server. Nothing is sent to
  another company.
- **Amounts by age** are added up by the database, so the screen stays fast with thousands of bills.
- **Shared with invoices:** the send panel, the buyer's page and the PDF maker. Invoices and quotations are tested again.

## 5. For your accountant
- **Cash of ₹2,00,000 or more.** Section 186 of the new Income-tax Act (before April 2026: section 269ST) forbids taking that
  much in cash from one person on a day, for one sale or for one occasion. The penalty can be as high as the amount. I read
  this in search results, among them the [tax department's page](https://www.incometaxindia.gov.in/w/section-186-41), which I
  couldn't open myself. Please have it confirmed, also the exceptions.
- **Discount after the invoice.** It doesn't lower the GST on the bill; for that you need a credit note, and the app has none in
  Phase 1. The rules for it changed in 2026, and I found different start dates. Ask before you give larger discounts.
- **TDS.** The app only notes the amount the buyer kept back. It doesn't check the rate or match it with your tax statement.

## 6. Files

```
prisma/schema.prisma, prisma/migrations/…_upi_links/            the change above (Q1)
src/app/(app)/money/page.tsx                                    with loading.tsx
src/app/(app)/payments/  page.tsx  new/page.tsx  [id]/page.tsx  each with loading.tsx
src/app/print/statement/[id]/                                   open bills on A4, for the PDF
src/app/api/customers/[id]/remind/                              opens WhatsApp with the reminder
src/features/payments/
  allocate.ts (+ test)      oldest first, own choice, TDS, discount, what stays as advance
  settle.ts, actions.ts     record, choose bills, use free money, cancel
  schemas.ts (+ test)       form rules, warnings for double entries and large cash amounts
  queries.ts, list-url.ts (+ test)                              list, one receipt, a customer's receipts
  components/               form, bill picker, list, receipt, choose bills
src/features/money/
  ageing.ts (+ test)        0–30, 31–60, 61–90, 90+; overdue; what a reminder asks for (Q2)
  queries.ts, remind.ts, statement.ts                           the list, the reminder, the buyer's page
  components/               totals, bar by age, customer lines, reminder panel
src/lib/upi.ts (+ test)     the UPI address
src/features/public-page/   "How to pay", QR code, Copy, the page with all open bills
src/server/public-links.ts  links for a customer's dues, 30 days
src/features/invoices/      Record payment, Remind; limits when TDS or a discount is on a bill
src/features/customers/     what they owe in the list, Payments tab
src/features/documents/     the line with dues in the quotation and order form
src/features/messages/, src/features/settings/                  reminder text; payment links on or off
src/components/layout/      Money and Payments: ready
messages/en.json, ta.json   money.*, payments.*
prisma/seed/data/payments.ts, prisma/seed/payments.ts           demo payments
```

## 7. Demo data
8 payments, dated from today: a bill paid in full, two bills with one payment, part payments by cash and UPI, one with TDS
(job work), one short by a small discount, one too large with the rest as advance, and one cancelled. Two customers were
reminded before. What stays open covers all four ages, with five customers overdue, for "Top 5 overdue" in step 11.

## 8. Checks before I hand it over
`npm run typecheck`, `npm run lint`, `npm test` and `npm run build`; then a click-through at 360 px and on desktop as all four
roles, in English and Tamil:
- **payments:** full, part, several bills, own choice of bills, too much, without a bill, with TDS, with a discount, both;
  everything adds up to the paisa after every round;
- **mistakes:** more on a bill than is open, TDS without a bill, a bill of another customer, a future date, the same payment
  twice, a double tap;
- **at the same moment:** two people recording a payment for the same bill; a payment while the invoice is being cancelled;
- **afterwards:** receipt cancelled, recorded again, moved to other bills; invoice cancelled with and without TDS on it;
- **by age:** bills of 0, 30, 31, 60, 61, 90 and 91 days; totals compared with the bills one by one; 5,000 bills for speed;
- **reminders:** overdue, not yet due, one bill, many bills, only old bills, an invoice not given yet, no mobile number;
- **the buyer's page:** paid meanwhile, link switched off, link older than 30 days, no UPI ID, no bank, above ₹1,00,000;
  the QR code is read back by a program and compared;
- **Sales and Supervisor:** no payment in the pages or the data behind them; refused requests sent directly to the server;
- **the database change** on the present data and on an empty database;
- **again:** invoices (change, cancel, make again, send), advances on orders, quotations, orders, the customer list and import.

Outside addresses stay blocked in the test browser. **What only you can test:** the QR code and the ₹1 link with real UPI apps, best
with two or three different ones, before the first real reminder goes out.
Then PROGRESS.md, README and `npm run seed:reset`.

## 9. Not in this step
Cheques, "Cheques in hand" and bounced ones (step 10); the cards on Home, "Received this month" and the daily summary (step 11);
the credit-limit warning (Phase 2). Reminders that go out by themselves need the official WhatsApp service (Phase 3).
Not in the spec, so not planned: a receipt as PDF or a thank-you message, a full account statement with all bills and payments
between two dates, interest on late payment, money paid back as an entry of its own, and online payment that the app confirms by
itself (that needs a payment company and costs a fee). Tell me if you want one of them.

## 10. Decided while building
- **"What is the rest?" is asked only for a small shortfall**, up to 10% of the ticked bills. Above that it simply stays open.
- **Moving a receipt:** untick a bill and its money goes to the other ticked ones by itself, unless you typed the amounts.
- **The note in the QR code** is the bill number when there is one bill, otherwise the customer's name. You find it on your bank
  statement.
- **A reminder isn't sent when the open amount changed** since the text was written (somebody recorded a payment). The text is
  then new and you look at it again.
- **After "Switch off link"** the next reminder has a new address; the old one stays closed.
- **"Reminded" and the last payment** are in the customer's own history too, so nothing is stored twice.
- **Sales** see what customers owe in the customer list and when they write a quotation or order, but not Money to receive.
- **What a demo reminder asked for** is what was open on that day, before the demo payments.
