# Step 5: Follow-ups (plan)

> Status: **approved with all defaults and built, 24-12-2026.** Written against `PROJECT_SPEC.md` §6.7 and
> `PHASE1_PLAN.md` (§3 default 11, §6 screens and badge colours, §7 roles, §8 step 5). What was decided while building
> is in §9.

## What you'll be able to do
Note "call Karthik on Saturday about the polo rate" on a customer or an enquiry; open the app in the morning and see whom
to call today and who was forgotten; call or WhatsApp from the list; mark it done with what they said; and plan the next
call in the same step.

**What it won't do:** the app doesn't ring or send a phone notification. That isn't in the spec for Phase 1. Staff see
their follow-ups when they open the app; default 1 makes them hard to miss.

---

## 1. Questions (I need your answer)

**Q1. On a customer's or enquiry's page, should staff see that a colleague already has a follow-up there?**
Approved: staff see only their own follow-ups, the owner sees everyone's. But all of Sales can open the same enquiry, so
Priya and a colleague could call the same buyer on the same day without knowing.
→ *My default:* **one line, without the note:** "Priya Rajan also has a follow-up here on 26-12-2026". The Follow-ups
screen still shows only your own.
Alternatives: show colleagues' follow-ups there in full, or show nothing.

**Q2. May staff give a follow-up to someone else?**
The spec has an "assigned staff" field, but doesn't say who may fill it.
→ *My default:* **yes.** It starts on yourself, and Owner, Sales and Accounts can choose another person. Priya can then ask
Lakshmi to call about a payment. Once it's given away, it's on the other person's list and no longer on yours.
Alternative: only the owner can give follow-ups to others.

**Q3. Must staff write what happened when they mark one done?**
→ *My default:* **yes**, but one tap is enough: **No answer · Will call back · Still deciding · Price too high** fill the text,
and you can add to it. Without this, "Done" tells you nothing about the call.
Alternative: optional. Quicker, but many will be empty.

**Q4. An enquiry is marked Won or Lost. What happens to its open follow-ups?**
Approved for quotations: converting a quote to an order closes its follow-ups. Enquiries weren't mentioned.
→ *My default:* **the same: Won and Lost both close them**, and the message says so ("2 follow-ups closed"). If the tap was a
mistake, **Open again** on the enquiry brings them back.
Alternative: they stay open, and staff close each one by hand.

---

## 2. Defaults I'll use unless you say otherwise
1. **A number on the Follow-ups menu item:** how many of your own are due today or overdue. This is a small addition to the
   spec; say no if you don't want it. The number and the list also refresh when you come back to the app, so a phone left
   open overnight doesn't show yesterday's list.
2. **Four views, as approved:** **Today · Overdue · Upcoming · Done**, the first three with their count. The screen opens on
   Today. If something is overdue, a red line above the list says "2 are overdue" and leads there.
   Order: the most overdue first; the nearest date first in Upcoming; the latest first in Done. 20 per page.
   Search by name, mobile or note.
3. **Badges, as approved:** Due today amber, Overdue red with the days ("3 days late"), Upcoming grey with the date, Done
   green. The spec has no badge for one that was cancelled; it shows a grey **"Not needed"**.
4. **Every follow-up belongs to one customer or one enquiry**, as in the approved database. From their pages it's filled in.
   From the Follow-ups screen you search by name or mobile, among customers and open enquiries. Someone new is added as an
   enquiry first; the search offers that.
5. **When an enquiry's person becomes a customer**, the enquiry's follow-ups show on the customer's page too. Nothing is copied.
6. **Adding takes few taps:** what to do (**Call · Send price · Send sample · Ask about payment** fill the text) and the day
   (**Tomorrow · In 3 days · In a week**, or pick a date). Both are required; the day starts on Tomorrow. The chosen day is
   written out with its weekday ("Sat 26-12-2026"), because the phone's own date box may show month and day the American way,
   and so that you notice a Sunday. Sundays are allowed. Dates run from today to one year ahead.
7. **The ready words are saved as text**, in the language of the person who tapped them, like anything they type.
8. **A day, not a time.** The approved database keeps only the date. "After 4 pm" can go into the text.
9. **Mark done:** what happened, then **Next follow-up**: Not needed (it starts here) · Tomorrow · In 3 days · In a week · pick
   a date. The next one keeps the customer, the person and the text, which you can change. Both are saved together. A double
   tap makes one next follow-up, not two.
10. **Not needed** closes one without a call and asks for a short reason. Nothing is deleted; it stays under Done.
    **Open again** undoes a Done or Not needed by mistake. A next follow-up that was already planned stays.
11. **Change** (day, text, person) is for the person it's assigned to and the owner. The history keeps the old day, so the
    owner can see when a call was put off again and again.
12. **Owner:** sees everyone's, each with the person's name, and can choose one person or "Mine". The counts follow that choice.
13. **Handing an enquiry to someone else** takes the previous person's open follow-ups on it along.
14. **A login that's turned off:** its open follow-ups stay under that name in the owner's list. The question before turning
    it off says how many there are. The owner gives them to others one by one.
15. **A deleted customer or enquiry:** its follow-ups are hidden, and come back when it's restored.
16. **Roles, as approved:** Owner everyone's, Sales and Accounts their own, Supervisor none. Accounts can't see enquiries, so
    they can't be given a follow-up that belongs to one; the list of names leaves them out, and the server refuses it.

---

## 3. Screens

| Route | Who | What's on it |
|---|---|---|
| `/follow-ups` | Owner, Sales, Accounts | search, the four views, **Add follow-up**; the owner also gets a list of people. Phone: a card with the name, what to do, the badge, Call and WhatsApp icons, and a **Done** button. From 768 px: a table. Empty Today: "Nothing to follow up today" and what's next in Upcoming |
| `/follow-ups?add=1`, `?done=[id]` | same | the same list with a panel open, so Back closes it |
| `/follow-ups/[id]` | the person it's assigned to, and the owner | what to do, day, person, **Call · WhatsApp**, a link to the customer or enquiry (with what they want), **Done**, **Change**, **Not needed** or **Open again**, and History |
| `/customers/[id]` | Owner, Sales, Accounts | the **Follow-ups** tab ("Soon" until now) with **Add follow-up**: open ones first, then done ones with what happened |
| `/enquiries/[id]` | Owner, Sales | the **Follow-ups** tab, the same. It becomes the first tab, before History |

- `/follow-ups/[id]` isn't in the approved list of screens. I add it because the spec wants a History for every record, and so
  that a card opens a page, as in every other list.
- For someone else's follow-up, staff get "not found", the same as for one that doesn't exist.
- **On phones**, Sales have Follow-ups in the bottom bar. The owner and Accounts open it from the menu at the top. The approved
  **Quotes | Follow-ups** tabs come with Quotations in step 6.
- The activity log gets the type "Follow-ups" and sentences such as "Priya finished the follow-up with Meena Tex: No answer".

## 4. Database
No new tables and no migration: `FollowUp`, its three statuses and the indexes for these lists exist since step 1.

## 5. Files

```
src/app/(app)/follow-ups/
  page.tsx  [id]/page.tsx                each with loading.tsx
src/features/follow-ups/
  schemas.ts (+ test)       form rules, allowed dates
  due.ts (+ test)           today / overdue / upcoming in India time, days late, the quick days
  scope.ts (+ test)         whose follow-ups a person may see, and who can be given one
  list-url.ts (+ test)      search, view, person and page in the address
  queries.ts                lists, counts, detail, the search for a customer or enquiry
  actions.ts                add, change, done + next, not needed, open again
  with-enquiry.ts           close, bring back or hand over with an enquiry; quotations use it from step 6
  components/               add / change panel, done panel, list, badge, person filter, customer-or-enquiry search
src/features/enquiries/     actions.ts: Won, Lost, Open again and a new person also move the follow-ups
src/features/users/         the question before turning a login off names the open follow-ups
src/app/(app)/customers/[id]/, enquiries/[id]/   the Follow-ups tab
src/components/shared/
  use-url-panel.ts          a panel can carry an id (?done=…)
  day-choice.tsx            quick days or a date, written out with the weekday
  quick-words.tsx           ready words that fill a text box
  refresh-on-return.tsx     fresh data when you come back to the app
src/components/layout/      the number on the menu item; Follow-ups: ready
src/lib/permissions.ts      new: followUps.manage (Owner, Sales, Accounts); view and viewAll exist
src/server/activity-log.ts  new type: followUp
messages/en.json, ta.json   followUps.*; the text for undoing a customer import also names follow-ups
prisma/seed/data/follow-ups.ts   demo follow-ups
```

**Enquiries are touched** (status buttons and "Assigned to"), so I'll test those again. No new packages.

## 6. Demo data
10 follow-ups, with dates relative to the day you load them: 3 for today, 2 overdue, 3 upcoming and 2 done with what was
said. Most belong to Priya, two to Senthil and two to Lakshmi (payment calls). They hang on the demo customers and enquiries
that are already there; Meena Tex, who has waited 4 days for a price, is one of the overdue ones.

## 7. Checks before I hand it over
`npm run typecheck`, `npm run lint`, `npm test` (new tests for the days around midnight in India, who may see and get what,
form rules and list addresses) and `npm run build`; then a click-through at 360 px and on desktop as all four roles, in
English and Tamil:
- add from the Follow-ups screen, a customer and an enquiry; for yourself and for someone else;
- done with and without a next one, without saying what happened (refused), and with a double tap;
- change the day, Not needed, Open again; two people changing the same one at the same moment;
- Won, Lost and Open again on an enquiry with open follow-ups; hand an enquiry over; delete and restore a customer;
- a list left open until the next day;
- staff get nothing of a colleague's follow-ups except the line from Q1, and Accounts nothing about enquiries, not even in the
  data behind the page or by sending requests directly to the server; the Supervisor gets nothing at all;
- very long names and texts.

Then PROGRESS.md, README and `npm run seed:reset`.

## 8. Not in this step
Automatic follow-ups after a quotation is sent (step 6; the days are already in Settings → Numbers & terms) and after a
bounced cheque (step 10), ready-made WhatsApp messages (step 6), "Follow-ups today" on Home (step 11), staff-wise follow-up
reports (Phase 3), and phone notifications (not in the spec).

## 9. Decided while building
- **The number is also on the ☰ button** on phones: the owner and Accounts don't have Follow-ups in their bottom bar.
- **Staff who give their own follow-up away** go back to the list, because they may no longer open it.
- **The automatic refresh checks the connection first.** Without one, Next.js would reload the whole page and typed text
  would be lost.
- **The line about a colleague (Q1) also shows to Accounts** when that follow-up belongs to one of the customer's enquiries.
  It has only the name and the date, and doesn't mention the enquiry.
- **"Who does it" is hidden when only one person is possible.** If the next follow-up can't go to the same person (login
  turned off), it goes to whoever is saving it.
- **The red line about overdue ones** is only on Today, not on the other views.
- **In the table** the person stands under the day, and below 1280 px Done stands under the icons, so that what to do
  stays readable on a tablet.
- **The search offers only open enquiries**, as planned; from a closed enquiry's own page a follow-up can still be added.
- **Extra files:** `subject.ts` (what a follow-up belongs to), `src/lib/quick-words.ts`, `src/components/layout/nav-count.tsx`.
