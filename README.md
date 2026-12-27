# Pettagam

Customers, quotations, orders, GST invoices and money to receive, for small businesses in Tamil Nadu.
Works on phones and computers, in English and Tamil, and can be put on the home screen like an app.

- [On your computer](#on-your-computer): set it up and look around
- [Showing it to a client](#showing-it-to-a-client): a tour of 10 minutes
- [On your Android phone, over USB](#on-your-android-phone-over-usb): try it before you have a server
- [On a server](#on-a-server): from an empty server to the first company
- [Updates](#updates) and [Backups](#backups)
- [Commands](#commands), and [what to try after each step](docs/try-it.md)

---

## On your computer

You need:
- Node.js 22.13 or newer (developed on Node 26)
- MariaDB 10.11 or newer
- Google Chrome or Chromium, for the PDFs. In an unusual place: set `CHROME_PATH` in `.env`

```bash
npm install
cp .env.example .env
```

Fill in `.env`: the database password, and a random `SESSION_SECRET` (`openssl rand -base64 48`).

If the `pettagam` database and user don't exist yet, open MariaDB as an administrator (`sudo mariadb`) and run, with a password of
your choice:

```sql
CREATE DATABASE pettagam CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE pettagam_shadow CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'pettagam'@'localhost' IDENTIFIED BY 'choose-a-password';
GRANT ALL PRIVILEGES ON pettagam.* TO 'pettagam'@'localhost';
GRANT ALL PRIVILEGES ON pettagam_shadow.* TO 'pettagam'@'localhost';
```

Put the same password in both `DATABASE_URL` and `SHADOW_DATABASE_URL` in `.env`. If it contains `@ : / # ?`, write those characters
URL-encoded (for example `@` as `%40`). `pettagam_shadow` is an empty database that `prisma migrate dev` uses to check new migrations.

Then create the tables and the demo company, and start:

```bash
npm run db:deploy
npm run seed
npm run dev
```

Open http://localhost:3000.

### Demo logins
Password for all of them: `demo1234`. (Loaded on a server with an https address, the demo gets a random password, which is shown once.)

| Role | Name | Mobile |
|---|---|---|
| Owner | Senthil Kumar | 9000000001 |
| Sales | Priya Rajan | 9000000002 |
| Accounts | Lakshmi Narayanan | 9000000003 |
| Supervisor | Murugan Selvam | 9000000004 |

`npm run seed:reset` deletes the demo company's data and creates it again, with days counted from today. Other companies are not touched.

### A real company
```bash
npm run company:create
```
Asks for the company name, GSTIN and the owner's mobile number, then prints a temporary password.
The owner adds the staff from Settings → Staff & logins.

---

## Showing it to a client

Before they come:
1. Put your own WhatsApp number in `.env` as `DEMO_WHATSAPP_NUMBER`. Every demo customer then has it, so no stranger gets a message.
2. `npm run seed:reset`, then `npm run build` and `npm start`. The built app is much faster than `npm run dev`.
3. Log in as the owner. In a second, private window: log in as the Supervisor.

| Minutes | Show | Say |
|---|---|---|
| 0–1 | **Home**. Then switch to தமிழ் and back | What you are owed, what is late, what has to leave this week. Everything also in Tamil. |
| 1–3 | **Quotes → New quotation** for Noyyal Knit Exports, add the polo T-shirt, **Save and send** | It knows the last rate you gave them. The buyer gets a link and a PDF, in English or Tamil. |
| 3–4 | **QT-2627-0008 → Make order** | One tap, nothing is typed twice. |
| 4–5 | **The Supervisor's window → Orders** | They see what to make and by when. No prices, anywhere. |
| 5–6 | **INV-2627-0012 → Print or PDF** | A GST invoice in three copies. The numbers have no gaps, and a given invoice can't be changed any more. |
| 6–8 | **Money → Bhavani Textiles → Payment**, type `95000` | It closes the oldest bill by itself and keeps the rest on the next one. |
| 8–9 | **Money → Kongu School Uniforms → Remind** | A friendly reminder with all open bills and a UPI code to pay. |
| 9–10 | **Today's summary → Another chat**, and choose yourself | The day in one message, every evening. (**Send to my WhatsApp** goes to the demo owner's number, which is made up.) |

Questions that often come: *Cheques?* The menu has them, with bounced ones and a list of what is due. *Our old Excel list?* Customers →
Import from Excel, with old dues. *Without internet?* What you typed stays, and saves when the connection is back.

To open a buyer's link on a phone in the same Wi-Fi, set `APP_URL` to this computer's address, e.g. `http://192.168.1.5:3000`, open the
app at that address too, and build again.

### On your Android phone, over USB
The app can be put on a phone's home screen only from an https address, or from "localhost". Chrome can lend the phone this computer's
"localhost" through a cable:

1. On the phone: Settings → About phone → tap **Build number** seven times. Then Settings → Developer options → **USB debugging** on.
2. On the computer: `npm run build`, then `npm start`.
3. Connect the cable, and allow USB debugging when the phone asks.
4. In Chrome on the computer open `chrome://inspect/#devices` → **Port forwarding** → `3000` to `localhost:3000` → **Enable**.
5. In Chrome on the phone open `http://localhost:3000`, log in, then menu → **Put the app on your phone**.

An iPhone can't do this. It needs the server.

---

## On a server

This guide starts with an empty server and takes about an hour. Replace `crm.example.com` with your own address everywhere.

You need:
- a server with **Ubuntu 24.04**, an Intel or AMD processor (Chrome for the PDFs doesn't run on ARM), at least **2 GB memory** and 25 GB disk
- the **automatic backup** of the server's provider, switched on: a backup on the same server is gone when the server is gone
- a domain name, with an `A` record for `crm.example.com` that points to the server's IP address

### 1. A login of its own
Log in as `root` and create the user the app runs under. It gets the key you log in with:

```bash
adduser pettagam
usermod -aG sudo pettagam
rsync -a --chown=pettagam:pettagam ~/.ssh /home/pettagam
```

Open a **second** window and check that `ssh pettagam@crm.example.com` works without the password. Only then close the door for
`root` and for passwords. Everything from here on is done as `pettagam`:

```bash
printf 'PermitRootLogin no\nPasswordAuthentication no\n' | sudo tee /etc/ssh/sshd_config.d/00-pettagam.conf
sudo systemctl restart ssh
```

### 2. Firewall, time and memory
```bash
sudo ufw allow OpenSSH
sudo ufw allow 80,443/tcp
sudo ufw enable
sudo timedatectl set-timezone Asia/Kolkata
```

Building the app needs about 1.6 GB of free memory. With 2 or 4 GB in the server, add 2 GB on the disk:

```bash
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

### 3. Programs
```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y git curl nginx mariadb-server certbot python3-certbot-nginx
curl -fsSL https://deb.nodesource.com/setup_lts.x | sudo -E bash -
sudo apt install -y nodejs
sudo npm install -g pm2
curl -fLO https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb
sudo apt install -y ./google-chrome-stable_current_amd64.deb
```

### 4. Database
Make a password with `openssl rand -hex 24`, open MariaDB with `sudo mariadb`, and run:

```sql
CREATE DATABASE pettagam CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'pettagam'@'localhost' IDENTIFIED BY 'the-password';
GRANT ALL PRIVILEGES ON pettagam.* TO 'pettagam'@'localhost';
```

### 5. The app
```bash
mkdir -p ~/pettagam/shared
git clone https://github.com/ANISH-351/Pettagam.git ~/pettagam/source
cp ~/pettagam/source/.env.example ~/pettagam/shared/.env
chmod 600 ~/pettagam/shared/.env
nano ~/pettagam/shared/.env
```

In that file:

| Line | Value |
|---|---|
| `DATABASE_URL` | with the password from step 4 |
| `SHADOW_DATABASE_URL` | delete this line |
| `SESSION_SECRET` | from `openssl rand -base64 48` |
| `APP_URL` | `https://crm.example.com` |
| `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` | from `openssl rand -base64 32`. Take away the `#` in front |

Then build and start it. This is also the command for every update:

```bash
bash ~/pettagam/source/scripts/update-server.sh
```

It ends with "Done. Version … is running." Now let PM2 start the app again after a restart of the server. `pm2 startup` prints one line
that begins with `sudo`: copy it, run it, then save.

```bash
pm2 startup
pm2 save
pm2 install pm2-logrotate
```

### 6. The address, with https
```bash
sudo cp ~/pettagam/source/deploy/nginx.conf /etc/nginx/sites-available/pettagam
sudo sed -i 's/crm.example.com/YOUR.ADDRESS.HERE/' /etc/nginx/sites-available/pettagam
sudo ln -s /etc/nginx/sites-available/pettagam /etc/nginx/sites-enabled/pettagam
sudo rm /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d crm.example.com
```

certbot asks for an email address, gets the certificate from Let's Encrypt, and renews it by itself. `sudo certbot renew --dry-run`
checks that.

### 7. A backup every night
`crontab -e`, and at the end of the file:

```
30 1 * * * cd $HOME/pettagam/current && npm run --silent backup >> $HOME/pettagam/backup.log 2>&1
```

### 8. The first company
```bash
cd ~/pettagam/current && npm run company:create
```

Give the owner their mobile number and the temporary password. They choose their own at the first login.

### 9. Check
- `https://crm.example.com` opens the login, and `http://…` leads there too.
- Log in, make a quotation, open its PDF, open its link on a phone without Wi-Fi.
- On the phone: menu → **Put the app on your phone**.
- `cd ~/pettagam/current && npm run backup` shows a size and the number of entries.
- `sudo reboot`. After a minute the app is there again.
- `sudo ss -tlnp`: only 22, 80 and 443 stand on `0.0.0.0` or `[::]`. The app (3000) and the database (3306) stand on `127.0.0.1`.
- Tomorrow: a new file in `~/pettagam-backups`.

If something doesn't work: `pm2 logs pettagam` shows what the app says, `~/pettagam/update.log` the last updates, and
`/var/log/nginx/error.log` what Nginx says.

---

## Updates
Push the new version to GitHub, then on the server:

```bash
bash ~/pettagam/source/scripts/update-server.sh
```

It builds the new version beside the running one, saves a backup, brings the database up to date and switches. That takes some minutes,
but the app is away for a few seconds only. Until the switch, nothing changes for anybody: if a step fails, the old version keeps running.
If the new version doesn't answer after the switch, the old one is started again. Whoever has a form open can still save it.

- Something in `.env` changed: `bash ~/pettagam/source/scripts/update-server.sh --again`
- Ubuntu's own updates, now and then: `sudo apt update && sudo apt upgrade`, and `sudo reboot` when it asks for it

## Backups
**The first copy is the automatic backup of your server's provider.** Switch it on when you rent the server. It is the only one that
helps when the whole server is lost, and it contains the copies below too.

`npm run backup` saves the whole database, logos included, in one compressed file. The files are in `~/pettagam-backups` (or in
`BACKUP_DIR` from `.env`), and only the user the app runs under can read them. Kept are the last 14 days, and the first copy of each
month for a year. Each file is read again after it is written; only then are old ones deleted.

**Look once a month** at `~/pettagam/backup.log` and at the newest file: a backup that failed doesn't tell you by itself.

### Bringing one back
This sets back **everything, for all companies on that server**, to the time of the backup.

```bash
pm2 stop pettagam
cd ~/pettagam/current && npm run restore
pm2 start pettagam
```

It lists the backups, shows what is in the one you choose, saves the present state first, and waits for you to type `yes`. On your own
computer stop `npm start` or `npm run dev` instead of using `pm2`.

On a new server: do steps 1 to 6 above, copy the file there, then `npm run restore -- /path/to/the-file.sql.gz`.

---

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
| `npm run backup`, `npm run restore` | save the database, bring it back |
