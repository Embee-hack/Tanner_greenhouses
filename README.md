# Tanner Farm Management Platform (Self-Hosted)

This project is now independent of Base44.

The platform now has three modules behind a shared auth and app shell:
- `Greenhouse`: existing operations with shared debt integration
- `Poultry`: flock-based management
- `Goat Farm`: individual-animal management

Current stack:
- Frontend: React + Vite (`src/`)
- Backend API: Express + Prisma (`server/`)
- Database: Postgres (Neon-ready via `DATABASE_URL`)
- Auth: JWT-based email/password login
- File uploads: local disk (`/uploads`) served by API

Module routing:
- `/modules`: module selector after login
- existing greenhouse routes such as `/Dashboard`, `/Greenhouses`, `/Harvests` remain intact
- `/poultry/*`: poultry dashboards, records, forms, analytics
- `/goats/*`: goat dashboards, records, forms, analytics

Database notes:
- Existing greenhouse data remains on the legacy `EntityRecord` model and is unchanged
- Poultry and goat data now use dedicated Prisma tables
- SQL migration artifact for the module tables is in `prisma/migrations/20260312120000_add_farm_modules/migration.sql`

Role model:
- `admin`: full access (finance + users + all operations)
- `farm_manager`: operations-focused access (no user management, no finance pages)

Worker role model:
- Worker roles (for `Workers` records) can be customized by admins from the Workers page (`Manage Roles`).

## 1. Local Setup (macOS)

1. Install Node.js 20+.
2. Install dependencies:

```bash
npm install
```

3. Create backend env file:

```bash
cp .env.example .env
```

4. Set at least:
- `DATABASE_URL` (Neon Postgres URL)
- `JWT_SECRET` (long random value)

5. Create frontend env file:

```bash
cp .env.local.example .env.local
```

6. Sync Prisma schema to your DB:

```bash
npm run db:push
```

If you prefer reviewing the SQL first, inspect the migration file in `prisma/migrations/20260312120000_add_farm_modules/`.

7. Run API + frontend together:

```bash
npm run dev:full
```

8. Open `http://localhost:5173`.  
If this is a fresh DB, the app will show a setup screen to create the first admin user.

## 2. Upcoming Event Notifications (In-App + Email)

Current behavior:
- In-app notifications are shown in the admin bell panel for upcoming calendar events (next 24 hours).
- Email reminders are sent to all admin users from the backend scheduler (optional, controlled by env vars).

Gmail SMTP setup (no Resend required):
1. Turn on 2-Step Verification for your Gmail account.
2. Create a Gmail App Password.
3. Add these API env vars:
- `EVENT_REMINDER_ENABLED=true`
- `SMTP_HOST=smtp.gmail.com`
- `SMTP_PORT=465`
- `SMTP_SECURE=true`
- `SMTP_USER=yourgmail@gmail.com`
- `SMTP_PASS=<gmail-app-password>`
- `SMTP_FROM=yourgmail@gmail.com`
- `EVENT_REMINDER_LOOKAHEAD_HOURS=24` (optional)
- `EVENT_REMINDER_CHECK_INTERVAL_MINUTES=15` (optional)
- `EVENT_REMINDER_TIMEZONE=Africa/Lagos` (optional)

Quick test (after login as admin):
- `POST /api/reminders/test-email` sends a test message.
- `POST /api/reminders/run` manually runs reminder detection (`{"dry_run": true}` supported).

## 3. Production deployment

Deploy one Node web service for the React app, API, file uploads and reminder jobs.
Install dependencies with `npm ci --include=dev`, build with `npm run build`, and
start with `npm start`. The host supplies `PORT`. Set `DATABASE_URL` to the
existing Postgres database and keep the current `JWT_SECRET`.

## 4. Domain and storage

Use one public URL for both the app and its `/api` routes. Leave
`VITE_API_BASE_URL` unset, set `PUBLIC_BASE_URL` and `CLIENT_ORIGIN` to the
public origin, and point `UPLOADS_DIR` at persistent storage. See the
[deployment guide](DEPLOYMENT.md) for migration and verification steps.

## 5. Useful Commands

```bash
npm run lint
npm run build
npm run dev:server
npm run dev:client
npm run db:generate
npm run db:push
```


## 6. Debt management

Admins can open **Debts** from the header or the Finance navigation. The shared
ledger covers Greenhouse, Poultry, Goat Farm and general farm obligations:

- Receivables (money owed to the farm) and payables (money the farm owes).
- Customer/supplier contact records, manual debts and opening balances.
- Credit terms on all sales and expense forms (including combined Harvest & Sales): unpaid/partial status, actual
  amount paid and due date. Credit purchases also require a supplier name.
- Combined harvest saves and deletes update grade sales atomically; initial partial
  payments are allocated across grade sales to the cent.
- Linked debts update sale/expense payment status and amount paid atomically.
  Repayments are recorded in the ledger and do not create new sales or expenses.
- Partial payments, full settlements and payment reversals with mandatory reasons.
  Original payments remain visible after a reversal. Repeated submissions with the
  same payment request key are idempotent. Concurrent payments cannot overpay.
- Due dates and overdue flags use Africa/Lagos calendar dates. Header reminders
  show debts due within seven days or overdue. The page includes an aging report,
  currency-separated totals and filtered CSV exports.
- Customer/supplier statements download as standalone HTML, with all debts and
  payments, including reversals. Open the file and choose **Print / save as PDF**.
- Debt creation, term changes, payments, reversals and source edits have a
  transactionally saved audit trail. Debt and payment history cannot be deleted.
  Unlinked manual debts may be voided after all active payments are reversed.

### Database setup and deployment

The change is additive: `prisma/migrations/20261026120000_add_debt_management/migration.sql`
adds ledger tables and nullable payment fields to livestock transactions. No
historical balance is inferred from a partial-payment status.

The production start command runs `prisma db push`, so the additive
schema is applied on the next backend deployment. For local development:

```bash
npm run db:generate
npm run db:push
```

For deployments that apply SQL migrations manually, apply the new SQL migration
once to the existing schema instead of also running it through another migration
workflow. This repository's original setup uses `db push`; do not switch an
existing database to `prisma migrate deploy` without first baselining it.

### Review existing balances

Use **Review existing records**, select a transaction, confirm its customer or
supplier, enter its actual amount already paid, and set its due date. Legacy
partial/unknown transactions require an explicit paid amount. Existing expense
payment defaults do not prove historical settlement; review them against receipts.
Each source transaction can be linked once. Linking preserves its original
revenue/expense total. Farm managers retain existing paid-record operations;
credit transactions and debt management require admin access.

Linked amounts, counterparties and transaction dates are protected from ordinary
source edits. Due dates, references and notes can be updated from the debt page;
incorrect payments are corrected through reversal. Standalone debt amounts are
corrected by reversing payments, voiding the incorrect debt and creating its
replacement. Linked transactions retain their source and cannot be deleted.

Farm sales/expenses remain NGN. Standalone debts support NGN, USD, EUR and GBP;
payments use the debt's currency. Totals and statements keep currencies separate
and do not apply the header's display exchange rate.

### Optional email reminders

Set `DEBT_REMINDER_ENABLED=true` with the existing `SMTP_*` settings to enable a
daily admin digest of overdue debts and debts due in the next seven days. The
scheduler checks hourly, including a check at startup. It sends to admin users
only; it does not contact customers or suppliers. Duplicate deliveries are
prevented across API instances with a unique daily delivery claim. Failed or
uncertain deliveries are logged and retained in `DebtReminderDelivery`, without
automatic retries that could send duplicate emails. Email reminders default off.

### Verification

```bash
npm run test:debt
# Point ONLY at an isolated PostgreSQL test database with the current schema:
DEBT_TEST_DATABASE_URL=postgresql://... npm run test:debt:integration
# Optional: install Playwright locally or point PLAYWRIGHT_MODULE at its module:
DEBT_TEST_DATABASE_URL=postgresql://... npm run test:debt:browser
```

Integration tests create fixtures and admin users in that test database, start a
local API on port 55440, and verify source links, exact balances, rollback,
authorization, simultaneous payments, idempotency, reversals, legacy imports and
reminder deduplication. They do not send email. Browser verification also starts
Vite on port 55441 and checks forms, statements, routes and mobile layout.


## 7. UI refresh and review

The interface now shares one farm shell, accessible field/dialog primitives,
responsive tables, chart-data alternatives, local appearance preference and
Africa/Lagos date helpers. The earlier debt implementation remains integrated.

See [the UI review package](docs/ui-review/README.md) for before/after images,
route and form coverage, metric definitions, checks, and remaining data-policy
questions. This review uses anonymous fixtures; visual tests never seed or write
live farm data.

```bash
npm run test:ui
npm run test:ui:visual
npm run test:ui:forms
npm run test:ui:quality
```

Browser checks require Playwright or `PLAYWRIGHT_MODULE` pointing to its module.
They start temporary Vite previews on ports 55442–55444 and intercept all API
requests. Server schemas and existing farm records do not need changing for this
UI refresh.

## 8. Prototype-inspired design

The supplied interactive prototype now guides the app’s shared design, illustrated farm dashboards and record cards. Existing APIs, accounting rules and permissions are retained. See [design previews and verification](docs/prototype-design-review/README.md) for 46-route/four-width coverage, 39 form checks, prototype workflow checks and isolated database persistence results. Run `npm run test:ui:prototype` for the new explorer, navigation and card/table checks.

## 9. Individual prototype page layouts

The second prototype pass rebuilds the individual record workspaces, including the inventory shelves, crop timelines, nursery trays and Settings editor. See [current previews, behavior and verification](docs/prototype-page-review/README.md). Run `npm run test:ui:layouts` for the additional page-specific workflow checks.
