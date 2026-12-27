# Trying Pettagam, step by step

What to try after each step of Phase 1. The lists use the demo company: run `npm run seed:reset` first, because its days count from the
day it is loaded. Logins: see [Demo logins](../README.md#demo-logins).

## Step 1 (Company, users, languages)
1. Log in as the owner. Switch English / தமிழ் in the top bar.
2. Settings → Company: change the address, upload a logo, type a GSTIN from another state and watch the state change.
3. Settings → Numbers & terms: change the invoice prefix and next number, and read the "Next:" preview.
4. Settings → Staff & logins: add a staff member, share the login on WhatsApp, log in as them in a private
   window, set their own password. Then reset their password or turn their login off, and see them logged out.
5. Activity log: see every change, with old → new values.
6. Log in as Sales, Accounts and Supervisor: each sees only their own menu; Settings is refused.
7. Try all of it at phone width (360 px) and on a desktop.

## Step 2 (Customers)
1. As the owner, open Customers: search "erode" or part of a mobile number, tap a tag, open a customer.
2. Add a customer with the mobile 9000001001: "Is this the same customer?" appears. Open them, or add anyway.
3. Edit one, change the credit limit, and see old → new in History. Delete one, then restore it from the Deleted chip.
4. Customers → Import from Excel: upload `prisma/seed/files/sample-customers.xlsx`, tick "Update customers I already have", and
   check: 6 new, 1 to fill in, 1 already there, 4 with problems. Import, download the problem rows, then undo.
5. As Sales: no import, no delete, credit terms read-only. As Accounts: only credit terms can be changed.
   As Supervisor: no Customers at all.

## Step 3 (Items)
1. As the owner, open Items: search "6109" or "fabric", tap a category chip.
2. Add an item called "baby romper": "You already have this item" appears, with a link to it.
3. Add a hoodie with HSN 6110, GST 5% and rate 2600: a hint says garments above ₹2,500 are 18%. It can still be saved.
4. Change a rate and see old → new in History. Delete an item, then restore it from the Deleted chip.
5. Items → Import from Excel: upload `prisma/seed/files/sample-items.xlsx`, pick 5% for rows without a GST rate, tick
   "Update items I already have", and check: 7 new, 2 to update (old → new rates shown), 2 already there, 4 with
   problems. Import, then undo: the old rates are back.
6. New price list: "Download my items", change a few rates in Excel, upload it with "Update items I already have" ticked.
7. As Sales: add and edit, but no import or delete. As Accounts: view only. As Supervisor: items without rates.

## Step 4 (Enquiries)
1. As Sales on a phone: Customers → Enquiries tab. Meena Tex shows "Waiting 4 days" in red.
2. New enquiry: type a name and a new mobile, pick where it came from, save. It's on top of the list.
3. New enquiry with the mobile 9000001001: the app recognises Annai Garments and warns that they already have an open
   enquiry. Open it, or add anyway.
4. Open an enquiry: mark it as quoted, then Lost without a reason (refused), then with one. Open it again. See History.
5. On Meena Tex, tap "Add as customer": name and mobile are filled in. Save, and see the enquiry on the customer's page.
6. As the owner: hand an enquiry to someone else (Edit → Assigned to), delete one, restore it from the Deleted chip.
7. As Accounts or Supervisor: no Enquiries menu or tab, and http://localhost:3000/enquiries is refused.

## Step 5 (Follow-ups)
The demo days count from the day the data is loaded: run `npm run seed:reset` first if you loaded it earlier.
1. As Sales on a phone: Follow-ups in the bottom bar shows a red 3. Open it: 2 for today, and "1 is overdue" leads to
   Meena Tex.
2. Tap Done on Rainbow Boutique and save without text (refused). Tap "Still deciding", pick "In 3 days" as the next
   follow-up, save. The number is now 2, and the next one is under Upcoming.
3. Add follow-up: search "velan", tap "Call" and "Tomorrow", save.
4. Open a follow-up: change the day and see old → new in History. Mark it Not needed with a reason, then open it again.
5. Enquiries → Meena Tex → Lost: the message says that 1 follow-up was closed. "Open again" brings it back.
6. As the owner: everyone's follow-ups, each with a name. Pick one person under "Whose follow-ups". Hand an enquiry to
   someone else (Edit → Assigned to): its open follow-ups go along.
7. As Accounts: only their own two, and since step 10 one more for the bounced cheque. Customers → Kongu School Uniforms → Follow-ups shows one line each about Senthil's
   and Priya's, without the text. As Supervisor: no Follow-ups, and http://localhost:3000/follow-ups is refused.

## Step 6 (Quotations)
Run `npm run seed:reset` first: it adds 12 quotations, dated from today.
1. As the owner on a phone: Quotes → New quotation. Pick Noyyal Knit Exports, add the polo T-shirt: the list rate is filled in,
   and "Last rate: ₹272.00 − 2%" stands below with **Use**. Type a quantity and watch the total. Save draft.
2. Send on WhatsApp: switch between English and தமிழ் and read the message. "Open WhatsApp" opens it with the text ready.
   The demo numbers are made up: put your own in `DEMO_WHATSAPP_NUMBER` before you tap send.
3. On that quotation: "See what the buyer sees" and Download PDF. Then PDF in English and PDF in தமிழ்.
4. Make version 2, change a rate, save it as a draft: the buyer's page still shows version 1. Send it: now it shows version 2.
5. QT-2627-0008 (Kongu School Uniforms) → Lost, without a reason (refused), then with one. Its enquiry is lost too. Open again.
6. Enquiries → Meena Tex → Make quotation: saving also adds Meena Tex to your customers.
7. QT-2627-0004 goes to Bengaluru: IGST instead of CGST + SGST. QT-2627-0003 is expired: look at the buyer's page.
8. Settings → WhatsApp messages: change the text, watch the preview, try to save it without `{link}` (refused).
9. As Sales: the same, without Settings. As Accounts: look and open the PDF only. As Supervisor: no Quotes at all.

To open a link on your phone, set `APP_URL` in `.env` to this computer's Wi-Fi address, e.g. `http://192.168.1.5:3000`, and
use `npm run build` and `npm start`.

## Step 7 (Orders)
Run `npm run seed:reset` first: it adds 8 orders, dated from today.
1. As the owner on a phone: Orders. SO-2627-0004 is late and stands first. Try the chips and search for `0457` (a PO number).
2. Quotes → QT-2627-0008 (Kongu School Uniforms) → **Make order**. Save without a day (refused), pick "In 2 weeks", save. Its
   enquiry is won and its follow-up is closed. Go back: the quotation now leads to the order.
3. On that order: Start work, Mark as ready. **Other step** goes back or skips one.
4. **Record advance**: tap 50%, UPI, save. Then try more than what is left (refused). Cancel the receipt with the small button beside it.
5. **Cancel order** with a reason. The quotation stays won and offers Make order again.
6. As the Supervisor: no price anywhere. New order → Dheeran Exports, two items, a delivery date, save.
7. As the owner: chip **Rates to check** → open that order. The last rate stands next to each item. "Rates are right", or
   "Change the rates".
8. QT-2627-0001 has expired: Make order says so and still takes its prices.
9. Customers → Annai Garments → Orders tab. Then Delete: refused, because an order is open.
10. As Sales: make an order from a quotation, then look for the buttons to change it (there are none). As Accounts: record an
    advance, but don't move the order.

## Step 8 (Invoices)
Run `npm run seed:reset` first: it adds 12 invoices and 3 old bills, dated from today. Since step 9 some of them are paid.
1. As the owner on a phone: Invoices. The oldest due stands first. Try the chips and search for `Annai`.
2. INV-2627-0012 (Sakthi Sports Wear) isn't given yet. **Change** it, then **Print or PDF** → Print 3 copies. Now it can't be changed.
3. Orders → SO-2627-0004 (Annai Garments): two invoices are there and 150 polo shirts are open. **Bill the rest**, type 160 (a
   warning), save.
4. On that invoice: **Cancel invoice** with a reason, then **Make again**. The new one has the next number.
5. INV-2627-0002 → **Send again**: read the message, copy its link and open it in a private window. That is what the buyer sees.
6. INV-2627-0004 is IGST (Bengaluru); 0002 is late; 0005 is cancelled; 0011 was paid by its advance.
7. SO-2627-0004 → **Cancel order**: not possible while it has invoices. Customers → Annai Garments → Delete: refused as well.
8. Customers → Dheeran Exports → **Old dues** → add one without a number.
9. Customers → Import from Excel: the template has three more columns for old dues. Fill in two rows, check the total, import, undo.
10. As Accounts: make an invoice, and look for the button to cancel one (there is none). As Sales: a customer shows "To receive",
    but no invoices. As the Supervisor: nothing about invoices.

## Step 9 (Payments & Money to receive)
Run `npm run seed:reset` first: it adds 8 payments and 2 reminders, dated from today.
1. As the owner on a phone: Money. ₹3,12,571.00 to receive, ₹2,45,831.00 of it overdue. Tap a part of the ages, then **Overdue**.
2. **Payment** at Bhavani Textiles: type `95000`. INV-2627-0001 closes, the rest goes on 0009. Choose how it was paid, save.
3. On that receipt: **Choose bills**, untick 0001, save. Now 0009 is closed, and the rest stays as an advance.
4. **Payment** at Dheeran Exports: `84672`. The app asks what the missing ₹1,728 is. Tap **TDS**, save: the old bill is closed.
5. **Cancel receipt** with a reason, then **Record again**: the form is filled in.
6. Velan Stores: `20000` for a bill of ₹18,300. ₹1,700 stays as an advance.
7. **Remind** at Kongu School Uniforms: read the text, switch to Tamil and back. **Open WhatsApp** needs a real number
   (`DEMO_WHATSAPP_NUMBER`). Afterwards: customer → Payments → **See what the buyer sees**.
8. Settings → Bank & UPI: the QR code of your UPI ID and the ₹1 link. Put in your own UPI ID and try both with two or three
   UPI apps before the first real reminder goes out.
9. INV-2627-0007 was paid less TDS: **Cancel invoice** says which receipt has to be cancelled first.
10. As Accounts: a discount needs a note. As Sales: what customers owe is in the customer list, but no payments. As the
    Supervisor: no amounts at all.

## Step 10 (Cheques)
Run `npm run seed:reset` first: it adds 4 cheques, dated from today.
1. As the owner on a phone: Cheques. "Due this week" shows 730091 of Bhavani Textiles, dated in 5 days, without a button. Look at
   the other chips.
2. **Record a cheque**: Kongu School Uniforms, `32750`, tap **Cheque**, any six digits, a bank, today's date. Save: bill 341 is closed
   by it. Tap **Another cheque**: customer and bank are filled in.
3. Open that bill: **Cheque pending**, not Paid. Money: the customer is gone from the list, and "Cheques not cleared" went up.
4. Back in Cheques: the number in the menu is 1. **Mark as deposited**, then open the cheque: **Bounced**, tap "Not enough money", save.
   The bill is open again, and Follow-ups has "Collect payment" for today.
5. **Take back**: the bill is closed again and the follow-up is gone. Bounced once more, then **Deposit again**, then **Cleared**: now
   the bill is Paid.
6. Record the same number and bank again: the app asks first. Record one for Velan Stores: it says that a cheque of theirs bounced.
7. Orders → SO-2627-0007 → **Record advance** by cheque, then make its invoice: the advance is taken off and named as not cleared.
8. INV-2627-0012 (Sakthi Sports Wear) is closed by a cheque at the bank: try to delete the customer (refused).
9. As Accounts: the same, with Cheques in the bottom bar. As Sales or the Supervisor: no cheques anywhere.

## Step 11 (Dashboard)
Run `npm run seed:reset` first: the days in the demo data count from the day you load it.
1. As the owner on a phone: Home. Tap **Money to receive**, **Overdue** and **Received this month**: each opens the list with the same
   sum. Go on with open orders, follow-ups and quotes.
2. Scroll down: the five customers with the largest overdue amounts, follow-ups to do, orders due this week. Tap a line, then
   **See all**.
3. The bars: tap a month, and the exact amount stands below.
4. Record a payment for Bhavani Textiles, then go back to Home: less to receive, more received this month.
5. **Today's summary**: one enquiry, one quotation, one order, ₹20,000 in cash. Look at **Yesterday** too.
6. **Send to my WhatsApp**: WhatsApp opens with the text. The demo owner's number is made up, so use **Another chat** for a try, or
   put your own number at the owner in Settings → Staff & logins. You then log in with that number.
7. **Change the text** in Settings → WhatsApp messages, look at the preview, send again.
8. As Sales, Accounts and Supervisor: other cards and lists. The Supervisor sees no prices. `/summary` is refused.
9. The first steps show up in a new company only: `npm run company:create`, then log in there.

## Step 12 (On the phone, without internet, backups)
Use the built app for this: `npm run build`, then `npm start`. With `npm run dev` there is no "No connection" page.
1. Without internet: open Customers → **Add customer** and type a name. In Chrome press F12 → Network → **Offline**. A line at the top
   says "No internet". Save: the text stays, and a message says why. Switch back to **No throttling**, save again: one customer.
2. The same with a new invoice for Annai Garments. The numbers go on without a gap.
3. Offline, tap **Log out**: the app says that you are still logged in.
4. Stop the app (Ctrl+C) and tap Orders: **No connection**, in both languages. Start it again: the page goes on by itself.
5. Menu → **Put the app on your phone**. On a computer you see a code for the phone's camera, and in Chrome a button that installs it here.
   On a real phone: README, [On your Android phone](../README.md#on-your-android-phone-over-usb).
6. Invoices → INV-2627-0002 → **Send again**: copy the link and open it in a private window. Nothing there is about installing.
7. `npm run backup`, then delete a customer in the app. Stop the app, `npm run restore`, choose the backup, type `yes`, start the app:
   the customer is back. Try it once while the app runs, too: it refuses.
8. Settings → Company: the demo company has a logo now. Look at a PDF.
