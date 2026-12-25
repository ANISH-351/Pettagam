# Pettagam

Customers, quotations, orders, GST invoices and money to receive, for small businesses in Tamil Nadu.
Works on phones and computers, in English and Tamil.

> This README covers local setup for now. Server deployment (PM2, Nginx, HTTPS, backups) is added in step 12.

## Requirements
- Node.js 22.13 or newer (developed on Node 26)
- MariaDB 10.11 or newer, with the `utf8mb4` character set (needed for Tamil text)
- Google Chrome or Chromium, for the PDFs. In an unusual place: set `CHROME_PATH` in `.env`

## Local setup

```bash
npm install
cp .env.example .env
```

Fill in `.env`: the database password, and a random `SESSION_SECRET` (`openssl rand -base64 48`).

### Database setup
If the `pettagam` database and user don't exist yet, open MariaDB as an administrator (for example
`sudo mariadb`) and run, with a password of your choice:

```sql
CREATE DATABASE pettagam CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE pettagam_shadow CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'pettagam'@'localhost' IDENTIFIED BY 'choose-a-password';
GRANT ALL PRIVILEGES ON pettagam.* TO 'pettagam'@'localhost';
GRANT ALL PRIVILEGES ON pettagam_shadow.* TO 'pettagam'@'localhost';
```

Put the same password in both `DATABASE_URL` and `SHADOW_DATABASE_URL` in `.env`. If it contains
`@ : / # ?`, write those characters URL-encoded (for example `@` as `%40`).
`pettagam_shadow` is an empty scratch database that `prisma migrate dev` uses to check new migrations.

Then create the tables and the demo company:

```bash
npm run db:deploy
npm run seed
npm run dev
```

Open http://localhost:3000.

## Demo logins
Password for all of them: `demo1234`

| Role | Name | Mobile |
|---|---|---|
| Owner | Senthil Kumar | 9000000001 |
| Sales | Priya Rajan | 9000000002 |
| Accounts | Lakshmi Narayanan | 9000000003 |
| Supervisor | Murugan Selvam | 9000000004 |

`npm run seed:reset` deletes the demo company's data and creates it again (other companies are not touched).

## A real company
```bash
npm run company:create
```
Asks for the company name, GSTIN and the owner's mobile number, then prints a temporary password.
The owner adds the staff from Settings → Staff & logins.

## Try step 1
1. Log in as the owner. Switch English / தமிழ் in the top bar.
2. Settings → Company: change the address, upload a logo, type a GSTIN from another state and watch the state change.
3. Settings → Numbers & terms: change the invoice prefix and next number, and read the "Next:" preview.
4. Settings → Staff & logins: add a staff member, share the login on WhatsApp, log in as them in a private
   window, set their own password. Then reset their password or turn their login off, and see them logged out.
5. Activity log: see every change, with old → new values.
6. Log in as Sales, Accounts and Supervisor: each sees only their own menu; Settings is refused.
7. Try all of it at phone width (360 px) and on a desktop.

## Try step 2 (Customers)
1. As the owner, open Customers: search "erode" or part of a mobile number, tap a tag, open a customer.
2. Add a customer with the mobile 9000001001: "Is this the same customer?" appears. Open them, or add anyway.
3. Edit one, change the credit limit, and see old → new in History. Delete one, then restore it from the Deleted chip.
4. Customers → Import from Excel: upload `prisma/seed/files/sample-customers.xlsx`, tick "Update customers I already have", and
   check: 6 new, 1 to fill in, 1 already there, 4 with problems. Import, download the problem rows, then undo.
5. As Sales: no import, no delete, credit terms read-only. As Accounts: only credit terms can be changed.
   As Supervisor: no Customers at all.

## Try step 3 (Items)
1. As the owner, open Items: search "6109" or "fabric", tap a category chip.
2. Add an item called "baby romper": "You already have this item" appears, with a link to it.
3. Add a hoodie with HSN 6110, GST 5% and rate 2600: a hint says garments above ₹2,500 are 18%. It can still be saved.
4. Change a rate and see old → new in History. Delete an item, then restore it from the Deleted chip.
5. Items → Import from Excel: upload `prisma/seed/files/sample-items.xlsx`, pick 5% for rows without a GST rate, tick
   "Update items I already have", and check: 7 new, 2 to update (old → new rates shown), 2 already there, 4 with
   problems. Import, then undo: the old rates are back.
6. New price list: "Download my items", change a few rates in Excel, upload it with "Update items I already have" ticked.
7. As Sales: add and edit, but no import or delete. As Accounts: view only. As Supervisor: items without rates.

## Try step 4 (Enquiries)
1. As Sales on a phone: Customers → Enquiries tab. Meena Tex shows "Waiting 4 days" in red.
2. New enquiry: type a name and a new mobile, pick where it came from, save. It's on top of the list.
3. New enquiry with the mobile 9000001001: the app recognises Annai Garments and warns that they already have an open
   enquiry. Open it, or add anyway.
4. Open an enquiry: mark it as quoted, then Lost without a reason (refused), then with one. Open it again. See History.
5. On Meena Tex, tap "Add as customer": name and mobile are filled in. Save, and see the enquiry on the customer's page.
6. As the owner: hand an enquiry to someone else (Edit → Assigned to), delete one, restore it from the Deleted chip.
7. As Accounts or Supervisor: no Enquiries menu or tab, and http://localhost:3000/enquiries is refused.

## Try step 5 (Follow-ups)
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
7. As Accounts: only their own two. Customers → Kongu School Uniforms → Follow-ups shows one line each about Senthil's
   and Priya's, without the text. As Supervisor: no Follow-ups, and http://localhost:3000/follow-ups is refused.

## Try step 6 (Quotations)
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

## Try step 7 (Orders)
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

## Try step 8 (Invoices)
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

## Try step 9 (Payments & Money to receive)
Run `npm run seed:reset` first: it adds 8 payments and 2 reminders, dated from today.
1. As the owner on a phone: Money. ₹4,49,916.00 to receive, ₹2,55,831.00 of it overdue. Tap a part of the ages, then **Overdue**.
2. **Payment** at Bhavani Textiles: type `100000`. INV-2627-0001 closes, the rest goes on 0009. Choose how it was paid, save.
3. On that receipt: **Choose bills**, untick 0001, save. Everything is on 0009 now.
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

## Commands
| Command | What it does |
|---|---|
| `npm run dev` | development server |
| `npm run build` / `npm start` | production build / run it |
| `npm run typecheck`, `npm run lint`, `npm test` | checks |
| `npm run db:migrate` | make and apply a new migration after changing `prisma/schema.prisma` |
| `npm run db:deploy` | apply migrations (servers, and first setup) |
| `npm run db:studio` | browse the database |
| `npm run seed`, `npm run seed:reset` | demo data |
| `npm run company:create` | new company with its owner |
