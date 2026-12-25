# Step 4: Enquiries (plan)

> Status: **approved with all defaults, built and tested (24-12-2026).** Written 23-12-2026 against `PROJECT_SPEC.md` §6.5
> and `PHASE1_PLAN.md` (§6 screens and badge colours, §7 roles, §8 step 4). What changed while building is in §10.

## What you'll be able to do
Note down who asked for what while you're still on the phone (name, mobile, what they want, where they came from);
see at a glance who is still waiting for a price; mark each enquiry Quoted, Won or Lost with the reason; and turn an
enquiry into a customer without typing anything twice.

---

## 1. Questions (I need your answer)

**Q1. May staff mark an enquiry "Quoted" or "Won" by hand?**
The spec's path is New → Quoted → Won / Lost. Quotations come in step 6 and orders in step 7, so until then nothing in
the app could move an enquiry forward by itself. Small deals are also often settled on the phone, without a written quote.
→ *My default:* **yes, by hand, with one tap.** From step 6 on, a quotation made from the enquiry moves it to Quoted by
itself, and turning that quotation into an order moves it to Won (approved). The buttons stay for deals settled on the phone.
Alternative: only the app changes these two. The numbers are then stricter, but Quoted and Won stay empty until steps 6
and 7, and phone deals are never counted.

**Q2. Should a salesperson see the enquiries of other salespeople?**
Follow-ups are private to each person (approved). For enquiries, the approved roles table only says that Sales has access.
→ *My default:* **yes, all of them**, with a **Mine** chip. If Priya is on leave and her buyer calls, whoever picks up can
see what was asked. Each enquiry belongs to the person who added it, and can be handed to someone else.
Alternative: Sales sees only their own, and the owner sees all. Choose this if your salespeople compete for buyers.

**Q3. An existing customer asks for something new. Is that an enquiry too?**
→ *My default:* **yes.** When the mobile number belongs to a customer, the form says "This is **Annai Garments**" and links
the enquiry to them, so nobody adds them a second time. The customer's page gets an **Enquiries** tab with a "+ New enquiry"
button. That tab isn't in the spec's list of tabs; say no if you don't want it.
Alternative: enquiries are only for new people. Existing customers go straight to a quotation in step 6, and what they
asked for until then isn't recorded.

**Q4. Must every enquiry have a mobile number?**
→ *My default:* **no, but it's asked for right after the name**, and an enquiry without one shows an amber **"No mobile"**
badge. If it were required, staff would type 9999999999 for a walk-in who won't give a number, and that is worse than an
empty field.
Alternative: required. Every enquiry can then be called back, but some walk-ins won't be recorded at all.

---

## 2. Defaults I'll use unless you say otherwise
1. **Quick add:** a panel that slides up over the list, with name, mobile, what they want, and source. Only the **name** and
   **source** are required. If you don't know the name yet, type something like "WhatsApp, 500 polos" and correct it later.
2. **Source:** WhatsApp, Phone call, Walk-in, IndiaMART, Reference, Other, as large buttons. It starts on the one you used
   last, because the spec asks to remember such values. You see it before saving, and changing it is one tap.
3. **The same number again.** It's checked when you leave the mobile field, and again on save:
   - *Another enquiry that's still open (New or Quoted):* "Priya noted an enquiry from this number on 21-12-2026: **Open it** /
     **Add anyway**". A warning, not a block.
   - *A customer:* the enquiry is linked to them. With two firms on one mobile you pick which one, or "Neither".
   - *A deleted customer:* the owner can restore them. Otherwise the enquiry is saved without a link.
4. **Status buttons** on the enquiry:

   | Now | You can |
   |---|---|
   | New | Mark as quoted · Won · Lost |
   | Quoted | Won · Lost |
   | Won, Lost | **Open again**: goes back to what it was before |

   Every change is in the enquiry's history, with who and when.
5. **Lost** always asks for a reason: Price too high, Bought elsewhere, No reply, Delivery time, Quality, Other. A note is
   optional. These six are already in the approved database, and later reports count them.
6. **List order:** New first, then Quoted, then Won and Lost; newest first inside each. 20 per page. Search by name, mobile
   or what they want. Chips: All, New, Quoted, Won, Lost, Mine, and Deleted (owner).
7. **Age:** "Today", "Yesterday", "4 days". A **New** enquiry that has waited 2 days or more shows "Waiting 4 days" in red,
   because nobody has given a price yet. Won and Lost show only the date.
8. **Badge colours, as approved:** New and Quoted amber, Won green, Lost red, always with the word.
9. **Add as customer** opens the customer form with the name and mobile filled in. Saving creates the customer and links the
   enquiry in one step, so a failure can't leave half of it done. I open the form instead of creating the customer silently
   because the GSTIN and state decide CGST + SGST or IGST later. If the number already belongs to a customer, you're offered
   **Use this customer** instead.
   The spec's one-tap "customer + quotation" arrives with step 6, as the **Create quote** button in the same place.
10. **Won without a customer** is allowed; the app then suggests "Add as customer". It doesn't insist.
11. **Assigned to:** the person who adds it. The owner and Sales can change it to any active owner or salesperson. If a
    login is turned off, that person's enquiries stay visible to everyone and can be handed over.
12. **Mobile numbers only**, as with customers. Landlines can go into "what they want".
13. **Roles, as approved:** Owner and Sales. Accounts and Supervisor have no Enquiries screen, no tab and no data from it.
    **Delete and restore are owner only**, and deleting only hides, as with customers and items.
14. **WhatsApp** opens the chat. Ready-made messages come with step 6.

---

## 3. Screens

| Route | Who | What's on it |
|---|---|---|
| `/enquiries` | Owner, Sales | search, chips, **New enquiry**. Phone: a card per enquiry (name, what they want in 2 lines, source, status, age; Call and WhatsApp icons). From 768 px: a table that also shows who it's assigned to. Empty: "No enquiries yet" with a button to add one |
| `/enquiries?add=1` | Owner, Sales | the same list with the quick-add panel open. It has its own address, so Back closes it, and Home can open it directly later |
| `/enquiries/[id]` | Owner, Sales | name, status, age; **Call · WhatsApp**; what they want; source; assigned to; the linked customer; **Add as customer** (or **Open customer**); the status buttons; Follow-ups ("Soon"); History; Edit; Delete (owner). A deleted one shows Restore |
| `/customers/new?enquiry=[id]` | Owner, Sales | the customer form, filled in from the enquiry |
| `/customers/[id]` | Owner, Sales | new **Enquiries** tab with "+ New enquiry" (Q3) |

- **On phones and tablets**, Customers and Enquiries get two tabs at the top (**Customers | Enquiries**), as approved.
  Accounts sees Customers without the tabs. On a computer both are in the sidebar.
- Edit uses the same panel as quick add, plus "Assigned to".
- The activity log gets the type "Enquiries" and sentences such as "Priya marked Kumar Textiles as Lost: Price too high".

## 4. What happens to the customer
- An enquiry keeps the name and mobile you typed, even after it's linked. The customer's own details are never changed by it.
- Undoing a customer import already leaves customers with an enquiry alone. The text of that question will say so too.
- Deleting a customer doesn't delete their enquiries; the link shows "Deleted".

## 5. Database
No new tables and no migration: `Enquiry`, its sources, statuses and lost reasons exist since step 1.

## 6. Files

```
src/app/(app)/enquiries/
  page.tsx  [id]/page.tsx                each with loading.tsx
src/features/enquiries/
  schemas.ts (+ test)       form rules, sources
  status.ts (+ test)        which change is allowed from which status, "Open again", age and waiting
  list-url.ts               search, chip and page in the address; back to the same place, as in Items
  queries.ts                list, detail, same-number check
  actions.ts                add, edit, status, link a customer, delete, restore
  components/               enquiry-sheet (add / edit), enquiry-list, status-buttons, lost-dialog, same-number notice
src/features/customers/
  actions.ts                createCustomerAction also links the enquiry, in the same transaction
  components/customer-form  can start filled in; the duplicate warning can offer "Use this customer"
src/app/(app)/customers/    new/ reads ?enquiry=; page.tsx gets the phone tabs; [id]/ gets the Enquiries tab
src/components/shared/contact-buttons.tsx   Call and WhatsApp move here from customers, for both
src/lib/permissions.ts      new: enquiries.delete (Owner); enquiries.manage exists
src/components/layout/nav-items.ts  Enquiries: ready
src/server/activity-log.ts  new type: enquiry; new action: status
messages/en.json, ta.json   enquiries.*
prisma/seed/data/enquiries.ts   demo enquiries
```

**The Customers form is touched**, so I'll test adding, the duplicate warning and editing a customer again. No new packages.

## 7. Demo data
10 enquiries for Sri Valli Knit Fashions, in all four statuses and from all six sources, with dates relative to the day you
load them: one from today, one New that has been waiting 4 days, some Quoted, some Won and linked to demo customers, and
some Lost for different reasons. Most belong to Priya, a few to Senthil.
The ones without a customer use your own number (`DEMO_WHATSAPP_NUMBER` in `.env`), so a demo never messages a stranger.
It's still empty; until you fill it in, they show made-up numbers.

## 8. Checks before I hand it over
`npm run typecheck`, `npm run lint`, `npm test` (new tests for the status rules, age around midnight in India, form rules)
and `npm run build`; then a click-through at 360 px and on desktop as all four roles, in English and Tamil:
- add an enquiry with a new number, a customer's number, the number of an open enquiry, and a number shared by two customers;
- every status change, Lost without a reason (refused), and Open again;
- Add as customer, including a double tap (one customer, not two);
- a check that Accounts and Supervisor get no enquiry data, not even in the page behind the screen;
- the Customers form again, as above.

Then PROGRESS.md, README and `npm run seed:reset`.

## 9. Not in this step
Follow-ups and reminders on an enquiry (step 5), Create quote and automatic Quoted (step 6), automatic Won from an order
(step 7), the enquiry numbers on Home and in Today's summary (step 11), win rate and lost-reason reports (Phase 3), and
fetching leads from IndiaMART automatically or importing enquiries from Excel (neither is in the spec).

## 10. Decided while building
- **Back to New** on a Quoted enquiry undoes a tap by mistake.
- "Whose number is this?" always offers **Someone else** (the plan said "Neither"), also when only one customer has the number.
- After **Add as customer** or **Use this customer**, the app opens the customer's page on its Enquiries tab.
- The add / edit panel doesn't close when you touch beside it, so nothing typed is lost. Back, ✕ and Esc close it.
- Search also finds the linked customer's name.
- If someone else changed the status while the enquiry was open on your screen, your tap changes nothing and the screen
  shows the new status.
- File names differ a little from §6: `enquiry-form`, `enquiry-panels`, `status-actions` and `same-number`.
