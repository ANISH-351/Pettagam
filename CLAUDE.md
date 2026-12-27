@AGENTS.md

# Pettagam: working rules

Business CRM for small Tamil Nadu units: customers, quotations, orders, GST invoices, money to receive.
Mobile-first, English + Tamil. The full spec is `PROJECT_SPEC.md`; the approved build plan is `PHASE1_PLAN.md`;
what is done and what is next is in `PROGRESS.md` (keep it updated after every module).

## How we work
- Build only the module asked for. Never start the next one on your own.
- Show a plan first (files, tables, screens) and wait for an OK.
- Ask, don't guess, when a business rule is unclear.
- After each module: `npm run typecheck`, `npm run lint`, `npm test` and `npm run build` must pass;
  then say how to test it in the browser (360 px phone width and desktop).
- Use current stable library versions and read their current docs. For Next.js, read
  `node_modules/next/dist/docs/` first: this version (16.5, Cache Components) differs from older examples.

## Rules the code must follow
- **No hard-coded UI text.** Every visible string lives in `messages/en.json` and `messages/ta.json`
  (same keys; `messages/messages.test.ts` checks this). Tamil is natural spoken Tamil; common business words
  (Invoice, GST, Order) stay in English letters.
- **Company scoping.** Server code reaches business tables through `getAppContext()` / `getActionContext()`
  (`src/server/auth/current-user.ts`), whose `db` adds `companyId` to every query (`src/server/tenant.ts`).
  Use the raw `prisma` client only for cross-company lookups (login, unique phone/email checks) and scripts.
- **Permissions on the server.** Every page checks `can(user.role, "...")` (`src/lib/permissions.ts`) and
  renders `<NoAccess />` when not allowed; every Server Action calls `getActionContext("permission")`.
  Hiding a button is never the only protection.
- **Validate with zod on the server.** Field errors are translation keys from `errors.*` (`src/lib/validation.ts`),
  translated by `translatedFieldErrors()`.
- **Activity log.** Every create / update / delete / status change calls `logActivity()` inside the same
  transaction, with `diffFields()` for edits. Never log secrets.
- **Money** is `Decimal(14,2)`; calculate with `src/lib/money.ts` and `src/lib/gst.ts`, never with JS floats.
  Show money as `₹1,23,456.00`, dates as `DD-MM-YYYY`. "Today" means India time (`todayIST()`).
- **Document numbers** come only from `takeNextNumber()` inside the transaction that creates the document.
- **Money on invoices** changes only inside `moneyTransaction()` and through `src/features/payments/settle.ts`, which works out
  paid and left; `setBills()` there puts a receipt on bills. A receipt is never changed except for its bills, only cancelled.
  A cheque counts on its bills while it is `PENDING` (`IT_COUNTS` in `src/features/payments/advance.ts`); its steps go only through
  `src/features/cheques/actions.ts`, which notes in the activity log what "Take back" needs.
  **Money received** means receipts with status `CLEARED`, by their `clearedOn` day: sum them with `receivedByDay()`
  (`src/features/payments/queries.ts`), never by `paymentDate`.
  An invoice the buyer has (`givenAt`) is never changed, only cancelled.
- **Documents** (quotations, orders, invoices) share `src/features/documents/`: lines, tax, totals, pickers, saving and the
  A4 layout. PDFs come from `src/server/pdf/`, buyers' links from `src/server/public-links.ts`, and every WhatsApp message
  goes through `sendWhatsApp()` (`src/server/whatsapp/send.ts`).
- **Home** (`src/features/dashboard/`) counts with the functions of the modules, which use the same conditions as their lists. Who
  sees what stands in `cards.ts`; anything not listed there for a role isn't queried.
- **Migrations** must also work for the version before: during an update the old one still runs, and it is started again if the
  new one fails. Take away a column only one version after the code stopped using it.
- **Nothing financial is hard-deleted.** Masters get `deletedAt`; documents are cancelled with a reason.
- **Forms:** native `<form>` + Server Action, wired with `useFormAction()` and `useFieldIds()` from
  `src/components/shared/use-form.ts` (one toast per save, focus on the first error, unique field ids).
  The action returns `values` on error so fields keep what was typed. Tap targets are at least 44 px;
  inputs use the right `inputMode`.
- **Without internet nothing typed may be lost.** Forms get that from `useFormAction()`; a Server Action called without a form goes
  through `useServerCall()` (`src/components/shared/use-server-call.ts`), never directly. Whatever creates a document takes its id from
  `onceId()` and answers a second save with `savedAlready()` (`src/server/once.ts`), so saving again never makes two.
- **Nothing is kept in the browser:** no business data in caches, localStorage or the service worker (`src/features/install/`). Buyers'
  pages (`/p/…`) don't mention the app.
- **Content from outside** (scripts, pictures, fonts) is blocked by the headers in `next.config.ts`.
- **Lists:** cards on phones, a table from 768 px (`DataTable`). Every list has empty, loading (`loading.tsx`)
  and error states.
- **UI kit:** shadcn/ui `base-nova` style on Base UI. Components take a `render` prop (not `asChild`).
- **Cache Components:** signed-in screens read the session, so layouts export `instant = false` and every
  route folder gets a `loading.tsx`. Don't `use cache` business data. Next keeps up to 3 visited screens
  mounted but hidden: ids must be unique per screen, and anything that must not linger (a temporary password)
  goes inside `<ResetOnHide>`. Login and logout are full page loads.

## Commands
| | |
|---|---|
| `npm run dev` | dev server on http://localhost:3000 |
| `npm run typecheck` / `npm run lint` / `npm test` / `npm run build` | checks |
| `npm run db:migrate` | new migration after a schema change (dev); `npm run db:deploy` applies migrations |
| `npm run seed` / `npm run seed:reset` | demo company (Sri Valli Knit Fashions), one login per role |
| `npm run company:create` | a real company + its owner login |
| `npm run backup` / `npm run restore` | save the whole database / bring it back (all companies) |
| `scripts/update-server.sh` | on the server: new version, with backup and switch. Never run it here |

## Where things are
- `src/app/(app)/…` signed-in screens; `src/app/(auth)/…` login and password screens; `src/proxy.ts` sends
  logged-out visitors to `/login`.
- `src/features/<module>/` actions, schemas, queries and components of one module.
- `src/components/shared/` reusable pieces (PageHeader, FormField, DataTable, StatusBadge, ConfirmDialog …);
  `src/components/layout/` the app shell; `src/components/ui/` shadcn components.
- `src/lib/` pure helpers with tests (gst, money, dates, phone, gstin, numbering, permissions, validation).
- `src/server/` server-only code (db, tenant scoping, auth, activity log, numbering).
- `prisma/schema.prisma` the whole Phase 1 schema; `prisma/seed/` demo data. Its days count from today: use `at()` (`prisma/seed/at.ts`),
  no month or season in its texts.
- `scripts/` backup, restore, new company, server update; `deploy/` PM2 and Nginx. How to use them: `README.md`.
- `docs/try-it.md` what to try after each step; add a list there with every module.
