# Step 12: Demo data, app on the phone, backups, README (plan)

> Status: **approved with the defaults and built** (26-12-2026). Written 26-12-2026 against `PROJECT_SPEC.md` §6.13 and §7, and `PHASE1_PLAN.md`
> (defaults 13 and 14, "Files", §8 step 12, §9). It is the last step of Phase 1.

## What you'll be able to do
Show a client the whole app on any day of the year with data that fits together. Put Pettagam on a phone's home screen and open
it like any other app. Lose the connection in the middle of a form without losing what you typed. Get a copy of the database every
night, and bring one back with one command. Put the app on a server by following the README from top to bottom.

## What I found while planning
I looked at what is there and tried the app without a connection (360 px, test browser, nothing was saved):

| Found | What it means |
|---|---|
| **A save without internet throws the form away.** "Something went wrong. Your saved work is safe", and **Try again** brings an empty form | On a weak mobile network somebody loses a whole invoice they just typed. **This is the most important point of this step** |
| When the connection breaks after the server saved but before the answer arrives, saving again can make a **second** quotation, order, invoice without an order, or advance (read in the code, not tried) | Payments, orders from a quotation and invoices from an order are protected against this already |
| A tap on a link without internet shows the browser's own error page | Looks like the app is broken |
| The picture in the browser tab is still the logo of Next.js | Needs our own, the home screen too |
| The demo data has everything the spec lists. But nine texts name a season ("before Pongal", "after Christmas"), and two name a person who isn't the contact of that customer | Odd in a demo in June |
| The demo password stands in the README, and the project is public on GitHub | On a server anybody could log in to a demo company |

---

## 1. Questions (I need your answer)

**Q1. Should the app show data without internet?**
The spec calls it "a bonus, not required".
→ *My default:* **no.** Without a connection the app says so, keeps the open form, and goes on when the connection is back. Customers
and amounts are never stored on the phone: they would stay there after a logout or on a lost phone, and an old "to receive" is
worse than none.
Alternative: the last screens you opened stay readable for a day. That is a larger piece of work, better as a step of its own.

**Q2. Where should the second copy of the backup be?**
A backup on the same server is gone when the server is gone.
→ *My default:* **the automatic backup of the server's provider,** which you switch on when you rent the server. It usually costs a
little extra, needs no work, and contains our 14 nightly copies too. The README says so in the first lines about backups.
Alternative: also send each copy, encrypted, to your Google Drive with the tool rclone. No extra cost, but you have to register your own
access at Google first, because the shared one that comes with rclone
[is being switched off](https://rclone.org/drive/), and you must never lose the password of the encryption.

**Q3. Do you have a server and a domain name already?**
→ *My default:* **no.** I write the guide for **Ubuntu 24.04 LTS** with 2 GB of memory or more. This computer has the same base, so what
I try here is what runs there. You follow the guide when you have a server; if something doesn't fit, we correct it then.
If you have one, tell me its system (Ubuntu, Debian …) and memory, never its password.

---

## 2. Defaults I'll use unless you say otherwise

**Demo data**
1. **The amount of data stays as it is.** It matches the spec: 15 customers, 20 items, 10 enquiries, 12 quotations, 8 orders,
   15 bills, payments, 4 cheques, follow-ups, dues of every age. The 10 older paid bills from step 11 stay as well.
2. **Texts without a season,** and the right names in the two notes.
3. **It has to work on any day.** I load it as if today were 1 January, 1 March, 1 April, 10 April and just after midnight, and add
   everything up. In April the older documents carry the numbers of the old financial year, as in real life.
4. **A made-up logo** for Sri Valli Knit Fashions, so that PDFs and the buyer's page look complete.
5. **On a server** (an `https` address in `APP_URL`) the demo logins get a random password, shown once in the terminal, instead of the
   one everybody can read on GitHub. On your own computer nothing changes.

**The app on the phone**
6. **Our own icon,** the box from the logo: home screen, browser tab, iPhone. Name below it: Pettagam. It opens without the
   browser's address bar, on Home, or on the login.
7. **"Put the app on your phone"** in the menu. Where the browser can do it, one button is enough (Chrome on Android). On an iPhone it
   shows the steps: Share, then Add to Home Screen. It is gone once you use the app from the home screen.
8. **Buyers aren't asked to install anything:** their pages don't mention the app.
9. **No connection:** a page of our own in both languages with **Try again**, which also goes on by itself when the internet is back.
   While you are in the app, one line at the top says "No internet".
10. **A save without internet keeps the form,** in all forms: "No internet. What you typed is still here. Save again when the
    connection is back." Only a chosen file (logo, Excel) may have to be chosen again. The app never sends it again by itself.
11. **Saving again never makes a second one:** quotations, orders, invoices and advances get the protection that payments have.
    For customers, items and enquiries the app already warns about doubles.
12. **After an update** an app that was open for days gets the new version at the next tap. A form that can't be saved any more
    says so instead of disappearing.

**Backups**
13. **`npm run backup`** writes one compressed file with everything, logos included. It is readable only for the login the app runs
    under, and lies outside the project folder. PDFs aren't in it: the app makes them again.
14. **Every night at 1:30.** It keeps the last 14 days, as approved, plus the first copy of each month for a year: a mistake is
    sometimes noticed after three weeks.
15. **It checks itself:** the file must be complete. Otherwise it reports an error, and no older copy is deleted.
16. **`npm run restore`** brings a copy back. It shows from when it is and what is in it, saves the present state first, and asks you to
    type "yes". **It sets back all companies on that server,** not just one.

**Server and README**
17. **The guide in the README** starts with an empty server: login without root, firewall, Node, MariaDB, Chrome for the PDFs, the app
    with PM2 (starts again after a crash or restart), Nginx, HTTPS from Let's Encrypt, nightly backup, first company, and a
    short check at the end.
18. **An update is one command.** It makes a backup, builds the new version beside the running one, and switches only when it is
    ready: a few seconds of interruption. If something fails before that, the old version simply keeps running.
19. **From outside only Nginx can be reached,** not the app itself or the database. The app also gets the usual protection headers;
    today it has none.
20. **The README gets an order:** what it is, local setup, demo with a **10-minute tour for a client**, server, backups, updates. The
    "Try step 1 to 11" lists move to `docs/try-it.md`, because they are for testing.

---

## 3. Screens

| Route | Who | What's on it |
|---|---|---|
| Menu | everyone | new line **Put the app on your phone** |
| `/install` | everyone | new: the button, or the steps for your browser |
| no connection | everyone | new: one page in both languages, **Try again** |
| all screens | everyone | the line "No internet" |
| all forms | everyone | what you typed stays, with a message |

## 4. Technical choices
- **No database change, and no new package.** PM2 and Nginx are installed on the server only.
- **Service worker:** a small file of our own that keeps nothing but the "no connection" page. Chrome
  [doesn't need one for installing](https://developer.chrome.com/blog/update-install-criteria) any more; the page does.
- **Not used:** the new option of Next.js that sends a save again by itself when the connection returns. It is experimental, and it
  can't know whether the first try arrived. With money that is too risky.
- **The form is kept in one place,** `useFormAction()`, which all forms use. The confirm windows and buttons without a form (cancel,
  next step, delete) get the same message.
- **No second document:** the form carries a number of its own, from which the server makes the document's ID, as with payments.
- **Backup** with MariaDB's own `mariadb-dump`, as one consistent state while people go on working. The password never appears in the
  list of running programs or in a log.
- **One process of the app,** not several: one shared Chrome prints the PDFs, and small servers have little memory.
- **Open forms survive an update:** the server gets a fixed key for this in `.env`, and every version its own ID.
- **iPhone:** an app on the home screen has its own login, apart from Safari. PDFs and WhatsApp open in a window of their own; how
  this feels has to be tried on a real one.

## 5. Files

```
src/app/manifest.webmanifest/route.ts     name, colours, icons; linked on the login and signed-in screens only
src/app/icon.png, apple-icon.png, favicon.ico, public/icons/     our icon in all sizes
src/app/offline.html/route.ts             the page without connection, both languages
public/sw.js                              keeps that page
src/app/(app)/install/                    page, loading
src/features/install/                     the button, the steps, "No internet"
src/components/shared/use-form.ts         a lost connection keeps the form (+ test)
src/features/{quotations,orders,invoices,payments}/    no second document
src/components/layout/                    the line in the menu
next.config.ts                            headers, ID of the version
scripts/backup-db.sh, restore-db.sh       npm run backup, npm run restore
scripts/update-server.sh                  the update
deploy/ecosystem.config.cjs, nginx.conf   for PM2 and Nginx, with example.com as the address
prisma/seed/                              texts, names, logo, password on a server
README.md, docs/try-it.md, .env.example, .gitignore (no backup ever gets into Git)
messages/en.json, ta.json                 install.*, offline.*
```

## 6. Checks before I hand it over
`npm run typecheck`, `npm run lint`, `npm test`, `npm run build`; then at 360 px and on desktop, in English and Tamil:
- **without a connection:** every kind of form and button, a link, a reload, back again; the answer lost on the way back, for all
  documents with a number, and then saved again: one document, no gap in the numbers, all amounts add up;
- **nothing private on the phone:** what the browser keeps, before and after a logout;
- **installing:** what Chrome itself says about the app; the buyer's pages don't offer it;
- **demo data** on the five days above; `seed:reset` twice in a row; other companies untouched;
- **backup:** brought back into the empty second database and compared table by table; a full disk, a wrong password, a file cut off
  in the middle, no database; the files of 14 days and 12 months, with made-up dates;
- **restore:** the wrong file, "no" as the answer, and the real one with the demo data;
- **server:** Nginx in front of the app on this computer: login, upload, PDF, buyer's link, and the login limit by the visitor's
  address; an update that works and one that fails; how much memory building needs;
- **again:** the tests of steps 8 to 11 that save quotations, orders, invoices, payments and cheques.

**For this I need two programs that aren't on this computer: Nginx** (about 1 MB, from Ubuntu's own package server) **and PM2** (from npm).
I would unpack both into my temporary folder. Nothing gets installed, and no administrator password is needed. **Your OK for this plan
includes these two downloads;** say no if you don't want them, then I check the Nginx file by reading only.

**What I can't test here:** a real phone, a real server with a domain, HTTPS from Let's Encrypt, and starting after a reboot.

## 7. What you can try before you have a server
An Android phone with a USB cable is enough: Chrome on this computer can
[pass the app on to the phone](https://developer.chrome.com/docs/devtools/remote-debugging/local-server). There it should also be
possible to install it. The README explains the steps. For an iPhone you need the server with HTTPS.

## 8. Not in this step
- **After this step:** the UI polish pass, your fourth prompt in the spec.
- **Not in the spec, so not planned:** notifications on the phone, an app in the Play Store, Docker, a test server.
- **A failed backup doesn't tell you by itself.** It stands in the log, and the README asks you to look once a month. If you want a
  message, tell me; it needs a service that sends it.
- **One company alone can't be brought back** from a backup.
- **Committing and pushing** stay with you. Steps 10 and 11 aren't committed yet; I'd do that before this step starts.

## 9. Decided while building
- **Saving again:** each form carries a key, and the document's id is made from it. So the database itself refuses a second one, also when
  two saves arrive at the same moment. Besides quotations, orders, invoices, payments and advances it protects **old bills, enquiries and
  follow-ups**. The second save opens the first document and says "… was already saved".
- **Buttons without a form** (delete, language, status, log out …) say "No internet. Try again when the connection is back." The window they
  are in stays open. **Log out** says that you are still logged in, because without internet you are.
- **The "No connection" page is part of the service worker itself.** Nothing at all is stored in the browser's cache, not even that page.
- **"No connection" also appears while the app is being updated,** and goes on by itself. Buyers see "One moment, please" from Nginx.
- **On a computer** the install page shows a code for the phone's camera, and below it the button for this computer.
- **The backup and restore scripts are in TypeScript,** not shell scripts: they share the app's date and money code and have tests.
- **"14 days" are 14 days that have a backup.** After two weeks without a computer running, the older ones are still there.
- **Restore refuses while the app runs.** If it fails halfway, it puts back the state from before by itself.
- **Every version has its own folder on the server,** and the one before stays. That makes going back a matter of seconds.
- **On a server the demo gets a random password,** shown once. The password in the README is public.
- **Protection headers** forbid content from other addresses. A new outside service (maps, fonts, statistics) has to be allowed in
  `next.config.ts` first.
- **`npm run build` needs less memory than feared:** libraries and build together 1.5 GB at most. The update asks for 1.6 GB, disk included.
