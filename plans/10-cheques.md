# Step 10: Cheques (plan)

> Status: **approved with all defaults and built** (26-12-2026). Written the same day against `PROJECT_SPEC.md` §6.10 and §6.11, and `PHASE1_PLAN.md`
> (§3 Q2 and default 12, §5 badges, §6 screens, §7 roles, §8 step 10).

## What you'll be able to do
Record a cheque like any other payment and see which bills it closes. Open **Cheques** and see what can go to the bank this week.
Mark each cheque as deposited, then cleared or bounced. When one bounces, its bills are open again at once and somebody gets a
follow-up to call the customer.

## The rule we already have
You approved this in the phase plan (Q2), and this step builds it: **a cheque closes the bill as soon as you record it,** even one
dated next month. Until the bank has paid, the app shows that money separately.

*Example:* Bhavani Textiles owes ₹1,00,000 and gives a cheque dated 25-01-2027. "To receive" goes down by ₹1,00,000, and "Cheques
not cleared" goes up by ₹1,00,000. Reminders no longer ask for this bill. If the cheque bounces, both go back, and the bill is as
old and as overdue as if there had been no cheque.

---

## 1. Questions (I need your answer)

**Q1. A cheque bounced, and the customer says "put it in again next week". The same cheque?**
Banks take the same cheque again while it is valid, and this is common when there was too little money in the account.
→ *My default:* **yes, with "Deposit again".** The cheque keeps its receipt number and closes the same bills again. The history
shows every bounce.
Alternative: a bounced cheque is finished, and you record it again as a new receipt.

**Q2. A cheque came as an advance and hasn't cleared yet. Does the next invoice take it off?**
→ *My default:* **yes,** by the same rule as for bills. If it bounces, that invoice is open again. The invoice screen says
"₹30,000 of it by a cheque that hasn't cleared".
Alternative: the invoice takes it off only after the cheque has cleared. Safer, but you ask the customer for money although you
hold their cheque.

**Q3. Should a bounced cheque show the last day for a legal notice?**
Under section 138 of the Negotiable Instruments Act the written demand has to go out within 30 days after the bank told you about
the bounce. Miss it, and that way is closed for this bounce.
→ *My default:* **yes, one line:** "Legal notice possible until 25-01-2027. Ask your lawyer." The app only counts the days; it
writes no notice. This isn't in the spec.
Alternative: leave it out.

---

## 2. Defaults I'll use unless you say otherwise

**Recording a cheque**
1. **"Cheque" is the fourth way to pay** in Record payment and in Record advance on an order. It then asks for cheque number,
   bank and the date on the cheque. Everything else stays: oldest bill first, own choice of bills, TDS, discount, advance.
2. **Cheque number:** six digits, as printed at the bottom left. **Bank:** the one this customer used last is filled in; banks you
   have typed before are suggested.
3. **Two dates:** the day you got the cheque, and the date written on it. The second can be up to one year ahead.
4. **A cheque older than three months** when you get it isn't accepted, because the bank won't pay it.
5. **Already entered?** The same number and bank from the same customer gives a warning that names the first receipt, as for other
   payments. It doesn't block.
6. **Several cheques at once** (one for each month): after saving, **Another cheque** opens the form with customer and bank filled
   in. Each cheque has its own receipt number.
7. **Bounced before?** When you record a cheque from a customer whose cheque bounced earlier, the form says so.

**The way of a cheque**
8. **In hand → Deposited → Cleared or Bounced,** as in the spec. Each step is one button and a date, with today filled in.
9. **It can't be marked as deposited before the date on it.** Until then the list shows "from 25-01-2027" instead of the button.
10. **Tapped the wrong button?** **Take back** undoes the last step. Name and time stay in the history.
11. **Given back or typed wrong:** cancel the receipt with a reason, as for every payment. Its bills are open again.
12. **Valid until:** three months from the date on it. In the last two weeks the list warns in amber, after that in red: "Too old,
    ask for a new one". The app doesn't change its status by itself.

**When it bounces**
13. **It asks for the day and the reason.** One tap for: not enough money · signature differs · payment stopped · account closed;
    or type your own.
14. **All its bills are open again,** also by the TDS or discount that came with it. Money of it on no bill is gone too. The
    receipt stays in the list as "Bounced" and no longer counts.
15. **A follow-up for today,** "Collect payment: cheque 004512, ₹18,300, bounced", goes to whoever recorded the cheque. If that
    person no longer works with payments, it goes to whoever marked the bounce. "Deposit again" and "Take back" close it.
16. **From there** you can call, remind on WhatsApp, record another payment or deposit it again.

**The Cheques screen**
17. **Starts on "Due this week":** cheques in hand dated up to 7 days from today, and all earlier ones that aren't deposited yet,
    the oldest first. Chips: Due this week · In hand · Deposited · Bounced · Cleared · All. Search by cheque number, customer, bank
    or receipt number.
18. **Each line** shows customer, amount, cheque number and bank, date, its bills, and the button for the next step.
19. **A number beside Cheques in the menu** shows how many can go to the bank today, like the one at Follow-ups.
20. **A cheque has no page of its own.** A tap opens its receipt, which shows the cheque, its steps and the buttons.

**Where else it shows**
21. **Money to receive:** a line under the total, "Cheques not cleared ₹1,45,000: ₹95,000 in hand, ₹50,000 at the bank", which
    opens the list.
22. **Payments:** a chip "Cheque". The sum above the list counts a cheque only after it has cleared, as approved, and names the
    others beside it.
23. **Invoices:** a bill closed by a cheque that hasn't cleared has the amber badge **Cheque pending** instead of the green Paid,
    and a chip of its own.
24. **The buyer's pages** say "Cheque received, waiting for the bank" instead of "Paid". The page with all open bills names the
    cheques we have, so nobody pays twice.

**Who sees and does what** (as approved)

| | Owner | Sales | Accounts | Supervisor |
|---|---|---|---|---|
| Cheques: see, record, deposit, clear, bounce, take back | ✓ | – | ✓ | – |
| What a customer owes in total | ✓ | ✓ | ✓ | – |

25. **Sales aren't told about a bounced cheque.** They see that the customer owes more again, but not why.

---

## 3. Screens

| Route | Who | What's on it |
|---|---|---|
| `/cheques` | Owner, Accounts | new: the list (defaults 17 and 18), how many and the sum, the buttons for the next step |
| `/payments/new` | Owner, Accounts | "Cheque" with its three fields; **Another cheque** after saving |
| `/payments/[id]` | Owner, Accounts | the cheque with its steps and dates, valid until, the reason of a bounce, **Deposit again**, **Take back** |
| `/payments` | Owner, Accounts | the chip "Cheque", badges, the sum without cheques that haven't cleared |
| `/orders/[id]` | as before | an advance by cheque, and whether it has cleared |
| `/money` | Owner, Accounts | the line "Cheques not cleared" |
| `/invoices`, `/invoices/[id]` | Owner, Accounts | **Cheque pending**, chip and badge |
| `/customers/[id]` | as before | the Payments tab shows cheques and where they stand |
| `/p/[token]` | anyone with the link | "Cheque received, waiting for the bank" |

**Cheques** gets ready in the menu, and in the bottom bar of Accounts.

**Badges, as approved:** In hand and Deposited amber, Cleared green, Bounced red.

## 4. Technical choices
- **No database change and no new package.** The table for cheques exists since step 1.
- **A cheque is a payment** with the status "pending", "cleared" or "bounced", and one row with its number, bank and dates. Both
  change together in one transaction.
- **All money still goes through `settle.ts`** and its lock. Until now it counts only cleared money on a bill; it will count
  pending cheques too. Every place that asks for "cleared" today is looked at one by one (there are eight).
- **Correction:** my note in `PROGRESS.md` said that a cheque goes on bills only once it has cleared. That contradicted what you
  approved. The note is corrected.
- **Two people at the same moment** can't mark one cheque as cleared and bounced: the second one is told that it has changed.
- **Deposit again** closes the same bills as far as they are still open; the rest stays as an advance. If it came with TDS or a
  discount and its bill has been paid otherwise, the app asks you to record a new receipt.
- **Changed that already works:** recording and cancelling payments, advances on invoices, the payment and invoice lists, the
  buyer's pages. All of it is tested again.

## 5. For your bank, your lawyer and your accountant
I read these points in search results and on one RBI page, not in the law itself. Please have them confirmed before you rely on them.
- **Three months.** A cheque is valid for three months from the date written on it, and you may not change that date yourself; the
  Supreme Court [said so again in 2026](https://www.livelaw.in/supreme-court/s-138-ni-act-expired-cheque-cant-be-revalidated-by-altering-date-unilaterally-supreme-court-561541).
- **How fast it clears.** Since October 2025 banks clear cheques during the day. The next stage, an answer within three hours, was
  [put off until further notice](https://www.taxmann.com/post/blog/rbi-postpones-phase-2-of-ccsr-under-cheque-truncation-system).
  I found no newer date. The app doesn't depend on it: you mark a cheque as cleared when you see the money in your account.
- **Large cheques.** Buyers can confirm cheques of ₹50,000 and more to their bank in advance (Positive Pay). Banks may insist on it
  from ₹5,00,000, says the [RBI](https://www.rbi.org.in/scripts/FS_FAQs.aspx?Id=175). For large cheques, ask the buyer whether they
  did.
- **Legal notice (Q3).** 30 days for the notice, then 15 days for the buyer to pay, then about one month to go to court. A cheque
  can be presented again while it is valid, [said the Supreme Court](https://www.advocatekhoj.com/library/judgments/announcement.php?WID=3912).
  Whether that is still wise after a notice has gone out is a question for your lawyer.
- **GST.** The app changes nothing on the invoice when a cheque bounces. The GST return of that month stays as it is.

## 6. Files

```
src/app/(app)/cheques/page.tsx                                  with loading.tsx
src/features/cheques/
  steps.ts (+ test)         which step is possible when, valid until, due this week, last day for a notice
  schemas.ts (+ test)       number, bank, the dates, reason of a bounce
  actions.ts                deposit, clear, bounce, deposit again, take back
  queries.ts, list-url.ts (+ test)                              the list, sums, the number in the menu, banks used before
  components/               list, step buttons, bounce panel, the cheque on its receipt
src/features/payments/      "Cheque" in both forms, settle.ts counts pending cheques, warnings, chip, sums
src/features/follow-ups/    with-cheque.ts: plans the follow-up after a bounce, and closes it
src/features/invoices/      Cheque pending: status.ts (+ test), list, chip, invoice page
src/features/money/         the line "Cheques not cleared", the open-bills page of the buyer
src/features/public-page/   "Cheque received, waiting for the bank"
src/components/layout/      Cheques: ready, with its number
messages/en.json, ta.json   cheques.*
prisma/seed/data/cheques.ts, prisma/seed/cheques.ts             demo cheques
```

## 7. Demo data
4 cheques, as in the spec, dated from today:
- one in hand, dated in 5 days, for a part of a large bill (shows under "Due this week");
- one deposited yesterday, which closes a bill (**Cheque pending**);
- one cleared, for a part of an overdue bill;
- one bounced for "not enough money", with its bill open again and a follow-up for Accounts.

Five customers stay overdue and open bills cover all four ages, as step 11 needs them.

## 8. Checks before I hand it over
`npm run typecheck`, `npm run lint`, `npm test` and `npm run build`; then a click-through at 360 px and on desktop as all four
roles, in English and Tamil:
- **the whole way:** in hand, deposited, cleared; bounced; deposited again and cleared; each step taken back. After every step all
  bills, advances and sums are added up again;
- **with** one bill, several bills, more than the bills, no bill, TDS, a discount, as an advance on an order;
- **mistakes:** number too short, date over a year ahead, a cheque too old, deposited before its date, cleared before it was
  deposited, a day in the future, the same cheque twice, a double tap;
- **at the same moment:** cleared and bounced by two people; bounced while the invoice is being cancelled, or while a new invoice
  takes the advance;
- **meanwhile:** the bill was paid otherwise and the cheque is deposited again; invoice cancelled with a pending cheque on it;
- **dates:** due in 7 and in 8 days, valid until the last day and one day later, also at the end of a month (30 November plus three
  months);
- **the buyer's pages and the PDF** with a cheque in hand, cleared and bounced;
- **Sales and Supervisor:** no cheque in the pages or the data behind them; refused requests sent directly to the server;
- **again:** all payment tests of step 9 and the invoice tests of step 8.

Outside addresses stay blocked in the test browser. Then PROGRESS.md, README ("Try step 10") and `npm run seed:reset`.

## 9. Not in this step
The cards on Home, "Received this month" and the daily summary (step 11).
Not in the spec, so not planned: a photo of the cheque, a deposit slip to print, depositing several cheques with one tap, a
WhatsApp text of its own for a bounced cheque, charging the bank's bounce fee to the customer, cheques that you write to suppliers.
Tell me if you want one of them.

## 10. Decided while building
- **Take back reads the history.** Every step notes how the cheque stood before, so it goes back exactly: dates, bills, advance and
  follow-up. Several steps can be taken back one after the other.
- **A bounce stays noted** on a cheque that is deposited again: "It bounced once already, on …".
- **Deposit again, but the bill was paid otherwise:** the money goes on what is still open of the same bills, the rest becomes an
  advance. With TDS or a discount that has no bill any more, the app asks for a new receipt.
- **A bounced cheque's receipt isn't cancelled.** When the bounce was a mistake, take it back first.
- **A cheque that is too old today** can still be noted as deposited on a day when it was valid, on its receipt only.
- **Several cheques of the same amount on one day** don't bring up the question "Is this a second payment?": that is how cheques for
  each month are entered. The same number and bank does.
- **The advance on an order** warns about the same cheque too.
- **The reference number** is hidden for cheques, because the cheque has its own number.
- **After saving,** the app says "Closes INV-… once the cheque clears" and not "Paid in full".
- **Payments, chip "Cheque":** without bounced and cancelled ones. They are under All and in Cheques.
- **"Last payment"** in Money to receive and on the buyer's page counts a cheque only once it has cleared.
- **A customer with a cheque that hasn't cleared** can't be deleted.
