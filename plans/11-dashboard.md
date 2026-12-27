# Step 11: Dashboard (plan)

> Status: **approved with the defaults and built** (26-12-2026). Written 26-12-2026 against `PROJECT_SPEC.md` §4 and §6.12, and `PHASE1_PLAN.md`
> (§3 Q2 and defaults 9 to 12, §6 screens, §7 roles, §8 step 11).

## What you'll be able to do
Open the app and see how the business stands: money to receive, what is overdue, what came in this month, open orders, follow-ups
and quotations without an answer. Tap a number and you are in the list behind it. In the evening, open **Today's summary** and send
it to your own WhatsApp with one tap. A new company sees four first steps instead of an empty screen.

## How Home looks for the Owner (360 px)
The numbers are today's demo data.

```
 Hello, …                          Sat 26-12-2026
┌──────────────────────────────────────────────┐
│ ₹3,12,571.00                                 │
│ Money to receive                             │
│ Cheques not cleared: ₹1,27,345.00            │
├──────────────────────┬───────────────────────┤
│ ₹2,45,831.00 (red)   │ ₹7,19,298.00          │
│ Overdue, 5 customers │ Received this month   │
├──────────────┬───────┴──────┬────────────────┤
│ 5            │ 6            │ 4              │
│ Open orders  │ Follow-ups   │ Quotes pending │
│ 1 late       │ today,       │ 2 expired      │
│              │ 3 overdue    │                │
└──────────────┴──────────────┴────────────────┘
 [ Today's summary ]
 Overdue: top 5                          See all
 Follow-ups: today                       See all
 Orders due this week                    See all
 Received, last 6 months            ▂ ▄ ▃ ▅ ▄ █
```

On desktop the cards stand in rows of three, with the lists beside each other below.

---

## 1. Questions (I need your answer)

**Q1. "Top 5 overdue customers": who comes first?**
The two ways give a different order. On the demo data:

| | Largest overdue amount first | Longest overdue first |
|---|---|---|
| 1 | Bhavani Textiles, ₹89,064, 9 days | Dheeran Exports, ₹86,400, 105 days |
| 2 | Dheeran Exports, ₹86,400, 105 days | Kongu School Uniforms, ₹32,750, 65 days |
| 3 | Kongu School Uniforms, ₹32,750, 65 days | Velan Stores, ₹18,300, 50 days |

→ *My default:* **the largest amount first.** Home has room for five only, and a small old bill shouldn't push out a large one.
Amount and days are both shown. The Money screen stays sorted by days.
Alternative: the longest overdue first, as on the Money screen.

**Q2. The chart without the package named in the spec?**
The spec names Recharts for charts on the dashboard. We need one chart with six bars. Recharts brings ten more packages with it, and
the phone has to load it before the bars appear.
→ *My default:* **draw the six bars ourselves,** like the bar by age on the Money screen. No new package, and it shows at once.
Alternative: Recharts, loaded after the rest of the screen. It pays off if many charts follow, for example with the reports of
Phase 3; it can also be added then.

---

## 2. Defaults I'll use unless you say otherwise

**The cards**
1. **Every card opens the list it counts,** and both always show the same number.
2. **Money to receive** and **Overdue** are the sums of the Money screen. Below stands "Cheques not cleared", as approved: this money
   is no longer in "to receive", but isn't in your account either.
3. **Received this month** counts from the 1st to today: cash, UPI, bank transfers and cleared cheques, advances included. TDS,
   discounts and cancelled receipts don't count. **A cheque counts on the day it cleared:** received on 28 November and cleared on
   2 December, it belongs to December.
4. **Payments gets the chip "This month",** so that this card has a list too.
5. **Open orders** are Confirmed, In progress and Ready. Below, in red: how many are late.
6. **Follow-ups today** counts those due today; the overdue ones stand below in red. The Owner sees everyone's, the others their own.
   The number in the menu stays as it is: your own, today and overdue together.
7. **Quotes pending** are sent and still valid. Those past their date stand below as "expired", because nobody has answered them
   either.

**The lists,** five lines at most, with **See all**
8. **Top 5 overdue** (Q1): customer, overdue amount, days. A tap opens the customer's bills, where **Remind** is.
9. **Follow-ups:** overdue ones first, then today's, with the person's name for the Owner. A tap opens the follow-up.
10. **Orders due this week:** late ones first, then the next 7 days, today included.
11. **Nothing there?** One friendly line, for example "Nobody is overdue", instead of an empty box.

**The chart** (Owner)
12. **Received in each of the last 6 months,** counted like the card; the last bar is this month so far. The amounts stand above the
    bars in lakhs; a tap on a bar shows the exact amount.

**Today's summary** (Owner)
13. **Five numbers, as in the spec:** new enquiries, quotations sent, orders taken, money received, money to receive. Quotations and
    orders come with their value, received money with cash, UPI, bank and cheque apart. A cheque that came in today and hasn't
    cleared has its own line and isn't counted as received.
14. **Counted by the day in India:** enquiries by when they were added, quotations by when they were sent (a new version counts, but
    each quotation once), orders by order date without cancelled ones, money by the day of the payment.
15. **Today or Yesterday,** for those who look in the morning. "Money to receive" is always as of now, and the screen says so.
16. **Send to my WhatsApp** opens WhatsApp with the text ready, and you tap send. It goes to the mobile you log in with. The history
    keeps who sent it and when.
17. **Another chat** below it lets you choose the chat in WhatsApp, for your partner for example. If you log in with an email address
    only, this is the one button.
18. **The text can be changed** in Settings → WhatsApp messages, in English and Tamil, like the others. It goes out in the language
    of your screen.

**First steps** (Owner of a new company)
19. **Four steps, as in the spec:** company details → add items → import customers → first quotation. Each one leads to its screen
    and gets a tick by itself: address filled in, one item, one customer, one quotation.
20. **It disappears** when all four are done, or with **Hide**. After that the four screens are in the menu, as always.

**Home itself**
21. **The quick links of today go away.** Company, Staff, Activity log and Change password are in the menu.

**Who sees what on Home** (as approved: Sales follow-ups, quotes and enquiries; Accounts money and cheques; Supervisor orders due)

| | Owner | Sales | Accounts | Supervisor |
|---|---|---|---|---|
| Money to receive, Overdue, Received this month | ✓ | – | ✓ | – |
| Open orders | ✓ | – | – | ✓, late and due this week as cards too |
| Follow-ups today | everyone's | own | own | – |
| Quotes pending | ✓ | ✓ | – | – |
| New enquiries | – | ✓ | – | – |
| Cheques for the bank today | – | – | ✓ | – |
| List: top 5 overdue | ✓ | – | ✓ | – |
| List: follow-ups | ✓ | ✓ | ✓ | – |
| List: orders due this week | ✓ | ✓ | – | ✓, no prices |
| List: cheques due this week | – | – | ✓ | – |
| Chart, Today's summary, first steps | ✓ | – | – | – |

---

## 3. Screens

| Route | Who | What's on it |
|---|---|---|
| `/` | everyone | cards and lists by role, chart, first steps |
| `/summary` | Owner | new: Today · Yesterday, the numbers, **Send to my WhatsApp**, **Another chat** |
| `/payments` | Owner, Accounts | the chip "This month" |
| `/settings/messages` | Owner | the text of the summary joins the others |

**Today's summary** gets ready in the menu.

**The first message texts** (you can change them):

> {company_name}, {date}
> New enquiries: {enquiries}
> Quotations sent: {quotes} ({quotes_amount})
> Orders: {orders} ({orders_amount})
> Money received: {received}
> Money to receive: {pending}, of it overdue {overdue}

> {company_name}, {date}
> புது enquiry: {enquiries}
> அனுப்பிய quotation: {quotes} ({quotes_amount})
> Order: {orders} ({orders_amount})
> வந்த பணம்: {received}
> வர வேண்டிய பணம்: {pending}, அதில் நாள் கடந்தது {overdue}

## 4. Technical choices
- **No database change, and no new package** with my default in Q2. The message text and "Hide" have had their place in the
  database since step 1.
- **The card and its list use the same condition** in the code, not two copies of it, so they can't drift apart. The card "Received
  this month" and the last bar of the chart are one and the same sum.
- **All sums are added up by the database,** and the parts of Home are asked for at the same time. I'll measure it with 5,000 bills.
  Nothing is stored in between: Home always shows the current state.
- **Nobody is sent a number they may not see.** What a role doesn't see isn't asked for at all, and the Supervisor's orders come
  without prices, as in the order list.
- **Your own WhatsApp:** WhatsApp has a chat with yourself ("Message yourself"), says its
  [help page](https://faq.whatsapp.com/1785465805163404/?cms_platform=web). I found no official word that a link to your own number
  opens it on every phone, and I can't try it here. Please try it on yours; **Another chat** is there in case it doesn't work.
- **Changed that already works:** Home, the payment list, Settings → WhatsApp messages. They are tested again.

## 5. Files

```
src/app/(app)/page.tsx, loading.tsx                 Home, with a skeleton of its own shape
src/app/(app)/summary/page.tsx                      with loading.tsx
src/features/dashboard/
  cards.ts (+ test)         which role gets which card and list, and where each leads
  queries.ts                the numbers and lists of Home
  received.ts (+ test)      received by month, for the card and the chart
  setup.ts (+ test)         the four first steps
  summary.ts (+ test)       the numbers of one day, and the words for the message
  actions.ts                send the summary, hide the first steps
  components/               number card, short lists, chart, first steps, summary
src/features/payments/      the chip "This month"
src/features/messages/      the text of the summary; it needs no link, unlike the others
src/features/{orders,quotations,follow-ups,enquiries,money,cheques}/queries.ts    their conditions and short lists for Home
src/components/layout/      Today's summary: ready
messages/en.json, ta.json   home.*, summary.*
prisma/seed/                see below
```

## 6. Demo data
Today everything received lies in December, so the chart would have one bar, and Today's summary would be almost empty.
- **Older bills, already paid,** from the five months before, so the chart has six bars. They come on top of the 15 invoices in the
  spec, as old bills with their own numbers. "To receive" and the ages stay as they are; the receipt numbers move on.
- **Something for today:** one quotation sent, one order and one payment move from yesterday to today.
- The days count from the day you load the data. **Run `npm run seed:reset` before a demo.** In the first days of a month
  "Received this month" is small, as in real life.

## 7. Checks before I hand it over
`npm run typecheck`, `npm run lint`, `npm test` and `npm run build`; then a click-through at 360 px and on desktop as all four
roles, in English and Tamil:
- **every card against its list** and against a sum of my own, before and after: a payment, a cheque that clears, bounces and is
  taken back, a cancelled receipt, a late order, a follow-up done, a quotation past its date;
- **dates:** first and last day of a month, April (new financial year), just before and after midnight in India, a cheque from one
  month cleared in the next;
- **the summary:** today and yesterday, a quotation sent in two versions on one day, a cancelled order, no movement at all, a changed
  text; link, number and history, with and without a mobile. No real message is sent;
- **a new company:** nothing there, each step done one by one, Hide;
- **large numbers:** crores on a 360 px screen, long names, 5,000 bills;
- **Sales, Accounts, Supervisor:** no number on the page or in the data behind it that isn't theirs; `/summary` and its button
  refused when asked directly;
- **the chart:** contrast and colour blindness, keyboard, screen reader, a month without money.

Outside addresses stay blocked in the test browser. Then PROGRESS.md, README ("Try step 11") and `npm run seed:reset`.

## 8. Not in this step
Sending the summary by itself at 8 pm (later, with the WhatsApp API). Installing the app on the phone, backups and the deploy guide
(step 12). Reports by customer, item or month, win rate and staff performance (Phase 3).
Not in the spec, so not planned: buttons on Home such as "New quotation" or "Record payment", new invoices and bounced cheques in the
summary, a summary for Accounts or Sales, comparing with last month, choosing your own cards. Tell me if you want one of them.

## 9. Decided while building
- **Accounts, cheques:** the card counts the cheques due this week, because that is the list it opens. "2 can go to the bank today"
  stands below it. The plan had the bank's number as the large one.
- **"Orders due this week"** starts with the late ones: they are the most urgent. "See all" opens all open orders.
- **Payments, "This month":** a cheque that cleared on another day than you got it says so on its line, because that day counts.
- **The numbers above the bars** are in ₹ lakh; with larger or smaller amounts in crore, thousand or rupees, the same for all bars.
- **A quotation sent in several versions on one day** counts once in the summary, with the last version of that day.
- **Orders of the Supervisor without checked rates** say so in the summary, because their value can still change.
- **Yesterday's summary** shows "Money to receive" as of now. The app doesn't keep what it was the evening before.
- **The numbers in the message** are worked out again at the moment you tap, not taken from the screen.
- **A summary left open over midnight** still sends the day it shows, as long as that is today or yesterday.
- **Activity log:** "sent the summary of … on WhatsApp", with the text. The app can't see whether you tapped send in WhatsApp.
- **Hide** on the first steps can't be undone on the screen. Everything they lead to is in the menu.
