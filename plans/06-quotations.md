# Step 6: Quotations (plan)

> Status: **approved with all defaults and built, 25-12-2026.** Written 24-12-2026 against `PROJECT_SPEC.md` §3.5, §5 and §6.6, and `PHASE1_PLAN.md`
> (§2 PDFs and public links, §3 defaults 3, 5 and 6, §6 screens and badge colours, §7 roles, §8 step 6). What was decided while
> building is in §9.

## What you'll be able to do
Make a quotation from a customer or an enquiry, with GST worked out while you type and the last rate you gave this customer
under each item. Send it on WhatsApp with a link to the PDF, in English or Tamil. Change it later as version 2 and keep
version 1. See which quotations are waiting, expired, won or lost. The app plans the calls for day 2 and day 5 by itself.

This is the biggest step so far, because three things that invoices and payment reminders need later are built here: the PDF
maker, the public link page and the WhatsApp messages. I'll build it in two parts, each working on its own:
- **Part A:** form, list, versions, won / lost, automatic follow-ups.
- **Part B:** PDF, public link, WhatsApp, message texts in Settings.

I'll do both in one go. If you'd like to try part A first, say "stop after part A".

---

## 1. Questions (I need your answer)

**Q1. Which rate does a new line start with?**
The spec wants "Last rate given to this customer" shown for each item. It doesn't say which rate is filled in.
→ *My default:* **the rate from your Items list.** The last rate stands right below it: "Last rate: ₹185.00 on 12-11-2026",
and one tap on **Use** takes it. So after a price rise nobody gives the old rate without noticing. If the item has no rate in
the list, the last rate is filled in.
Alternative: the last rate is filled in, and the list rate stands below it.

**Q2. You send version 2. What does the buyer see when they open the old link again?**
→ *My default:* **the newest version**, with the line "Version 2 of 24-12-2026. This replaces version 1." The buyer never acts
on an old price. A PDF they already downloaded stays with them, of course.
Alternatives: the old link keeps showing version 1, or it stops working.

**Q3. A quotation that came from an enquiry is lost. Is the enquiry lost too?**
Approved: a won quotation makes its enquiry Won. Lost wasn't mentioned.
→ *My default:* **yes, with the same reason**, unless another quotation for that enquiry is still open.
Alternative: the enquiry stays Quoted, and staff close it by hand.

**Q4. Your company has no GSTIN in Settings. Does a quotation add GST?**
A business that isn't registered for GST may not charge it, and some small units aren't registered.
→ *My default:* **no GST is added**, and the form says why: "No GST, because your company has no GSTIN. Add it in Settings."
Alternative: GST is always added.
(Businesses under the composition scheme have a GSTIN but may not charge GST either. The spec doesn't mention them, so the app
doesn't handle them. Tell me if you expect such a client; it matters most for invoices in step 8.)

---

## 2. Defaults I'll use unless you say otherwise

**The form**
1. **Required:** a customer and at least one item with quantity and rate. Everything else is filled in or optional.
   At most 100 lines.
2. **Customer:** search by name or mobile. **+ New customer** asks only for name, mobile, GSTIN and state; the check for a
   number already in use is the same as in Customers.
3. **From an enquiry:** "Make quotation" fills in the person and shows what they want at the top. If they aren't a customer
   yet, saving creates the customer, links the enquiry and makes the quotation, all in one step.
4. **Items** come from the Items list, as approved; **+ New item** works inside the form. The same item can be on two lines.
   Each line can have a description (colour, GSM, sizes such as `S-100 M-200 L-200`).
5. **Quantity:** whole numbers for pieces, bags and rolls; decimals for kg, metres and dozens.
6. **Discount** is per line, in % or in ₹. A ₹ discount is for the whole line, not per piece. The database has no discount on
   the whole quotation.
7. **Rates are before GST**, as in the Items list. The GST rate comes from the item and can be changed on a line. The hint
   about garments above ₹2,500 also appears here, using the rate after discount. It never blocks.
8. **CGST + SGST or IGST** follows the customer's state, and the totals box says so ("Karnataka: IGST"), so a missing state is
   noticed. If the state changes while a quotation is still a draft, the app asks you to check the totals before sending.
9. **Rates are free:** Sales can give any rate or discount without an approval, as in the spec. The history shows who gave what.
10. **"Last rate"** comes from quotations that were sent, not from drafts. Invoices will count too from step 8.
11. **Valid until** starts from the days in Settings (now 15). **Terms** start from Settings and can be changed per quotation.
    They are printed as you typed them; the app doesn't translate them.
12. **Leaving with unsaved changes** gives a warning. A draft needs only a customer and one line, so save early.

**Numbers and versions**
13. **A draft gets its number at the first save** (`QT-2627-0001`). If a draft is deleted, its number stays unused. That is
    fine for quotations; only invoices must have no gaps.
14. **A draft is edited in place. After sending, an edit makes version 2**, as approved. Until v2 is sent, the quotation shows
    as "Draft · v2", the buyer still sees v1, and "Discard v2" goes back to v1.
15. **An old draft:** when you send a draft from an earlier day, the app offers to date it today and move "valid until" along.
16. **Names stay current:** a quotation prints the customer's and your company's present address, GSTIN and bank details.
    Items, rates, GST and terms of a sent version never change. (Invoices will freeze the buyer's details too, as approved.)

**Sending**
17. **Send on WhatsApp** first shows the message, which you can edit, and the language: English or Tamil, starting from
    Settings. The PDF, the page and the message use that language. Tapping **Open WhatsApp** saves the quotation as Sent and
    opens the chat. The app can't see whether you then pressed send in WhatsApp.
18. **Mark as sent** is for a quotation you printed or mailed. **Send again** is possible any time and adds no new follow-ups.
19. **The greeting** uses the contact person's name, or the business name if there is none.
20. **A customer without a mobile:** you can still open the PDF, copy the link or mark it as sent; "Add a mobile" is offered.
21. **Automatic follow-ups:** on day 2 and day 5 (Settings), for the person who sent it, as approved. One that would fall on a
    Sunday moves to Monday. When v2 is sent, the open automatic ones from v1 are replaced by new ones. Those written by hand stay.
22. **The enquiry** changes from New to Quoted when the quotation is sent, not while it is a draft. "Mark as quoted" stays for
    prices told on the phone.

**The link**
23. **The buyer's page** shows your name, logo and phone, the items with rates, the total, "valid until", **Download PDF**, and
    buttons to call or WhatsApp you. No login. Google can't list it, and WhatsApp's preview shows the quotation number but no price.
24. **The link has no end date.** After "valid until" the page says that the quotation has expired. **Switch off link** stops it
    at once; sending again makes a new one.
25. **"Opened 3 times, last on 26-12-2026"** is shown on the quotation, so staff know whether the buyer has looked. Your own
    visits and WhatsApp's automatic preview aren't counted.

**Won, lost, expired**
26. **Expired** shows by itself when "valid until" has passed. An expired quotation can still be won, lost or made into v2.
27. **Won** and **Lost** close its open follow-ups; Lost needs a reason, the same six as for enquiries. **Open again** undoes
    both, brings the follow-ups back and returns the enquiry to what it was.
28. **While an enquiry has an open quotation**, its Won and Lost buttons lead to that quotation, so the two can't disagree.
29. **Convert to order** comes with Orders in step 7, because there is nothing to convert to yet. Until then you mark a
    quotation as won; from step 7 a won one can still be made into an order.

**Who and what**
30. **Roles, as approved:** Owner and Sales make, send and change quotations, also each other's. Accounts can look and open the
    PDF. The Supervisor sees nothing.
31. **Deleting:** only a draft that was never sent, by the person who made it or the owner. Its history stays in the activity log.
32. **A deleted customer:** their quotations stay in the list with a "Deleted" badge, but can't be changed or sent until the
    customer is restored.

---

## 3. Screens

| Route | Who | What's on it |
|---|---|---|
| `/quotes` | Owner, Sales, Accounts | number, customer, amount, badge, date and "valid until", newest first, 20 per page. Search by number, name or mobile. Chips: All · Draft · Sent · Expired · Won · Lost · Mine. Cards on phones, a table from 768 px. On phones the tabs **Quotes \| Follow-ups**, as approved |
| `/quotes/new`, `/quotes/[id]/edit` | Owner, Sales | customer, one card per line on phones (a table on desktop), date and validity, notes, terms. The total stays at the bottom of the screen while you type. **Save draft** · **Save and send** |
| `/quotes/[id]` | Owner, Sales, Accounts | the quotation as the buyer gets it, v1 / v2 switch, next step (**Send on WhatsApp** · Mark as sent · Won · Lost · Make version 2), **PDF** in English or Tamil, link and how often it was opened. Tabs: Follow-ups, History |
| `/customers/[id]` | same | the **Quotations** tab ("Soon" until now) with **New quotation** |
| `/enquiries/[id]` | Owner, Sales | **Make quotation**, and the quotations made from it |
| `/follow-ups/[id]` | as before | a link to the quotation it is about |
| `/settings/messages` | Owner | the quotation message in English and Tamil with a live preview; "Back to the original text". The other three texts join with their steps |
| `/p/[token]` | anyone with the link | default 23. A wrong or switched-off link shows a friendly "This link doesn't work any more" |
| `/print/quotation/[id]` | only the PDF maker | a page nobody else can open: its address is signed and works for one minute |

**Badges, as approved:** Draft grey, Sent amber, Won green, Lost red, Expired grey.

**The PDF (A4):** logo, your name, address, GSTIN and phone; number, version, date, valid until; the buyer; the items with HSN,
quantity, rate, discount, GST % and amount; totals with CGST + SGST or IGST and round-off; GST per rate when there is more than
one; bank and UPI details; notes and terms. Long quotations repeat the table heading and number the pages.

**The first message texts** (the owner can change them):

> Hello {customer_name},
> Here is our quotation {number} for {amount}, valid until {valid_until}:
> {link}
> Please tell us if anything should change.
> {company_name}

> வணக்கம் {customer_name},
> எங்கள் quotation {number}, மொத்தம் {amount}. {valid_until} வரை இந்த விலை:
> {link}
> ஏதாவது மாற்ற வேண்டும் என்றால் சொல்லுங்கள்.
> {company_name}

A text without `{link}`, or with a placeholder the app doesn't know, can't be saved.

## 4. Technical choices
- **No new tables and no migration.** Everything quotations need exists since step 1.
- **One change to the approved plan: the app uses the Chrome that is already installed**, through `puppeteer-core`, instead of
  letting `puppeteer` download its own. npm asks for permission before it runs that download, and one Chrome is enough. On the
  server Chrome is installed once; the README will say how. A new line in `.env.example` can point to another Chrome.
- **Already tried on this computer** (Chrome 159, the app's own fonts): Tamil letters join correctly, the text can be copied
  from the PDF, 30 lines on two pages make 186 KB, and it takes 1 to 2 seconds. Puppeteer's latest version is tested with
  Chrome 160, so checking the two together is the first thing I do in part B.
- **PDFs are kept in `storage/pdf/`** and made again only when something on them changes. One is made at a time. Only a valid
  link or a signed-in person can start one.
- **`sendWhatsApp()`** is the one function that fills the text, writes "who sent what to whom" in the activity log and returns
  the WhatsApp link. The official WhatsApp API can replace it later without touching the screens.
- **Totals** are worked out in the browser while you type, and again on the server before saving, with the same tested code.
- **Two people editing the same draft:** the second one to save is told that it changed meanwhile.

**Good to know: the link needs your public address.** `APP_URL` in `.env` is `localhost` now, so links work only on this
computer. To try one on your phone, use this computer's Wi-Fi address there. For real buyers the app must be online with https
(README, step 12).

## 5. Files

```
src/app/(app)/quotes/
  page.tsx  new/page.tsx  [id]/page.tsx  [id]/edit/page.tsx     each with loading.tsx
src/app/(app)/settings/messages/page.tsx
src/app/p/[token]/page.tsx  pdf/route.ts                        the buyer's page and PDF
src/app/print/quotation/[id]/page.tsx                           the page the PDF is made from
src/app/api/quotes/[id]/pdf/route.ts                            PDF for signed-in staff
src/features/quotations/
  schemas.ts (+ test)       form rules, quantities per unit
  status.ts (+ test)        draft / sent / expired / won / lost, and which step may follow which
  versions.ts (+ test)      when an edit makes a new version, discard, dates when sending
  list-url.ts (+ test)      search, view and page in the address
  queries.ts                list, detail, last rates, the customer's and the enquiry's quotations
  actions.ts                save, new version, discard, sent, won, lost, open again, delete, switch off link
  with-enquiry.ts           moves the enquiry along with its quotation
  components/               form, list, badge, version switch, send panel, status buttons
src/features/documents/     shared with orders and invoices later
  line-editor.tsx  item-picker.tsx  customer-picker.tsx  totals-box.tsx  print-layout.tsx
src/features/follow-ups/    with-quotation.ts: plan, replace, close and bring back; the card names the quotation
src/features/messages/      default texts, placeholders (+ test), the settings form
src/server/whatsapp/        send.ts (sendWhatsApp), click-to-chat.ts
src/server/pdf/             browser.ts (shared Chrome), render.ts (kept PDFs), sign.ts (+ test)
src/server/public-links.ts  make, find, switch off, count visits
src/proxy.ts                lets /print/ through; the page checks the signature itself
src/components/layout/      Quotes: ready; the tabs Quotes | Follow-ups on phones
src/server/activity-log.ts  new type: quotation; new action: sent on WhatsApp
messages/en.json, ta.json   quotations.*, documents.*, publicPage.*, settings.messages.*
prisma/seed/data/quotations.ts   demo quotations
```

New package: `puppeteer-core`. **Enquiries, customers and follow-ups are touched**, so I'll test those again.

## 6. Demo data
12 quotations, as the spec asks: 2 drafts, 4 sent (one as version 2), 2 expired, 2 won and 2 lost. One goes to Bengaluru
(IGST), and one has a jacket above ₹2,500 (18% GST). Those for Kongu School Uniforms and Sakthi Sports Wear belong to the demo
enquiries that are already there. The sent ones have their automatic follow-ups, so the numbers on the Follow-ups screen go up.
The next new quotation continues the numbering.

## 7. Checks before I hand it over
`npm run typecheck`, `npm run lint`, `npm test` and `npm run build`; then a click-through at 360 px and on desktop as all four
roles, in English and Tamil:
- **totals:** compared with a calculation by hand: discount in % and ₹, two GST rates, CGST + SGST and IGST, round-off up and
  down, no GSTIN;
- **the form:** from a customer, an enquiry and the list; new customer and new item inside it; a double tap on Save (one
  quotation); two people saving at the same moment (two numbers, no clash); a refused save keeps every line;
- **versions:** draft, sent, v2, discard, send v2; the old link; last rate before and after;
- **PDF:** English and Tamil, 1, 30 and 100 lines, very long names, with and without logo; each one looked at, page by page;
- **the link:** wrong, switched off, expired and draft; nothing of another quotation or company can be reached; visits are
  counted correctly;
- **WhatsApp:** the text and number in the link are right, in both languages. I won't send any message;
- **won, lost, open again**, with and without an enquiry, and what happens to the follow-ups;
- **roles:** Accounts can't change anything, the Supervisor gets nothing, also with requests sent directly to the server;
- **when Chrome is missing or stops:** a clear message, and the rest of the app keeps working.

Then PROGRESS.md, README and `npm run seed:reset`.

## 8. Not in this step
Convert to order (step 7), "Pay by UPI" and QR on the link page (steps 8 and 9; a quotation prints the UPI ID as text), a warning
when the customer owes a lot (step 9), "Quotes pending" on Home (step 11), the win-rate report (Phase 3). Not in the spec, so not
planned: an "Accept" button for the buyer, copying a quotation, a discount on the whole quotation, sending by email.

## 9. Decided while building
- **"Mark as sent" opens the same panel** as sending, without the message: it still asks for the language and the date.
- **Send again** also works for a quotation that is won or lost, for a buyer who lost the message.
- **The quotation page shows only Call** at the top, because sending has its own WhatsApp button.
- **Enter goes to the next field** in the item lines instead of saving a half-typed quotation.
- **Without a GSTIN the lines keep their GST rate**, it just isn't added. It counts again once the company has a GSTIN.
- **An enquiry with a quotation is won or lost on the quotation**, not on the enquiry: its page leads there.
- **"Back to the original text"** in Settings removes the company's own message when you save, so later improvements reach it.
- **`puppeteer-core` instead of `puppeteer`:** it uses the installed Chrome and downloads nothing.
