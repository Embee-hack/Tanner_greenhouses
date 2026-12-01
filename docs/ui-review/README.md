# Tanner UI review — 26 October 2026

Current page-specific implementation and screenshots: [Individual prototype page review](../prototype-page-review/README.md).

The later prototype-inspired visual update and its current screenshots are documented in [Prototype design review](../prototype-design-review/README.md). The audit and metric decisions below remain applicable.

This implements the audit’s shared design and accessibility foundation across the current application. The existing debt implementation is preserved and uses the same new primitives. All verification used anonymous fixtures; no production records, users, settings, lifecycle states, or schemas were changed by this UI work. Nothing was deployed.

The reference audit is `/Users/mac/Downloads/Tanner_UI_UX_Audit_and_Codex_Brief.md`. Its optional data-model and connected-workflow proposals are recorded below as product decisions, rather than silently introduced into a visual refactor.

## Review images

- [Original dashboard](assets/dashboard-before.png) and [updated dashboard](assets/dashboard-after.png).
- [Module selection](assets/modules-after.png) and [dark appearance](assets/dashboard-dark.png).
- [Daily logs on mobile](assets/daily-logs-mobile.png), [mobile care-entry workspace](assets/daily-log-form-mobile.png), [mobile goat registry](assets/goat-registry-mobile.png), and [Add Goat](assets/goat-form-desktop.png).

Before screenshots use the original repository revision with anonymous fixtures. After screenshots include the current debt screens. The full local sets are `/tmp/tanner-ui-before`, `/tmp/tanner-ui-after`, and `/tmp/tanner-ui-forms`; selected screenshots and machine-readable reports are retained here.

## Implemented

- A light neutral workspace, forest navigation, restrained module accents, consistent typography and surfaces, and a persistent local light/dark preference. Core text/control colours are shared tokens.
- One app shell for all modules, a visible section switcher, a keyboard-accessible mobile drawer, contextual Help, named account/header controls, and a skip-to-content link.
- Action menus avoid modal body locks and delayed exit effects when opening editors; edit, draft duplication and delete cancellation are regression-tested.
- Accessible shared fields with label association, required/invalid semantics and error descriptions. Radix dialogs provide focus containment, Escape, restoration, background isolation, scroll locking, mobile full-screen layout, and reachable action footers.
- Bounded table rendering (25/50/100 rows), search, sorting, result scope, responsive record cards, visible status/actions and an optional comparison table. Livestock lists also have date, reference and available status filters.
- A task-oriented daily-care form with wider desktop layout, activity sections, multi-product spray mixtures, crop context, today’s missing-house entry points and compact coverage cards.
- Readable chart ticks and quieter grids; linear observation lines; accessible chart-data tables; clear no-record states; missing weights/production remain gaps. Sales show at most three leading products plus Other when necessary.
- Farm-local date defaults and calendar Today, unified active-plant and productivity calculations, truthful comparison units/ranking, financial-period controls and reconciliation disclosures.
- Livestock health identities resolved from their IDs, opening stock carried into the goat registration series, current poultry-house occupancy defined by active house/flock associations, clearly scoped stock estimates, preventive/clinical event wording, historical weight labels, and kid-survival terminology.
- Exchange-rate failures keep the existing display currency. Monetary entry labels remain NGN rather than changing with the display currency.
- Earlier debt pages, payment terms, statements, reversals, audit history and access checks remain in place.

## Metric definitions and decisions

| Area | Implemented definition / remaining decision |
|---|---|
| Active plants | Latest applicable population count for an active cycle, preserving a genuine zero. Otherwise use active-cycle planting counts as an explicitly labelled estimate. No cycle/count means unavailable. The same selector serves Dashboard, Detail and Compare. |
| Yield per plant | Active-cycle harvested kg divided by that shared plant count. Explicit cycle links are used; legacy unlinked harvests since an active planting date are included. Earlier/undated harvests do not establish current-cycle productivity. Missing/zero denominators are unavailable. |
| Recorded sale value | Aggregate SalesRecord only. Harvest revenue is never added again. Linked, independent and unmatched-in-scope sales are disclosed. Verified receipts use stored amount_paid; unknown settlement remains unknown. |
| Financial scope | Greenhouse financial summaries load the same complete source sets rather than conflicting 200/400/500-row limits. Dashboard cards offer all history / this month / last 90 days. Historical chart windows are labelled separately. |
| Cost allocation | Existing recorded expense allocation is retained. Entity margins exclude unallocated shared costs. Feed-log cost estimates are not added to expenses. Assigning shared costs or purchase/issue semantics needs a product/accounting decision. |
| Poultry stock | Initial birds less recorded losses/culls and recorded bird-sale quantities, across recorded flock states. Completed status alone does not prove disposal. Confirm stock/lifecycle policy before treating the estimate as a verified physical count. |
| Poultry ratios | Existing lifetime mixed-flock ratios are labelled as such; they are not represented as a daily laying rate or a validated layer-cohort productivity metric. Egg quantities with no recorded unit remain unspecified rather than inferred as trays/crates. |
| Goat growth | Cumulative registry entries carry opening registrations from before the displayed window. This is not current on-hand stock. |
| Goat breeding | Recent mating logs without a kidding outcome are awaiting a record, not diagnosed pregnancies. Kid survival is kids alive / kids born. |
| Historical discrepancy | The live audit’s money/quantity discrepancies were not “fixed” by editing data. Fetch limits and calculation mismatches were corrected and source/period disclosures added. Reconcile the actual independent imports and linkage records in a reviewed operational dataset. |

Pagination bounds rendered rows; it is client-side pagination over loaded records. Very large datasets still merit server-side aggregates and cursor pagination. No claim is made that this UI change adds a new scalable query architecture.

Optional animal/flock timelines, partial nursery-transplant models, veterinary protocol fields, explicit feed purchasing/consumption models and automatic lifecycle transitions remain separate features requiring data-model/owner review.

## Verification

- Lint, TypeScript checks and production build pass.
- Ten unit tests pass: six date/metric/chart tests plus four existing debt arithmetic/report tests.
- All 46 current routes checked at 390×844, 768×1024, 1366×900 and 1920×1027: 184 after screenshots, with no runtime errors, error banners or page-level horizontal overflow.
- 39 primary/configuration form surfaces checked for accessible field/button names, modal semantics, focus containment/restoration, Escape and contained width. Stock adjustment, worker details and incident details were also opened/cancelled.
- Add Goat checks required/invalid state, retained rejected input and a single in-flight save. Multi-product spraying, mobile section switching, an effective 200% desktop viewport, dark appearance and forced-colour/reduced-motion rendering were checked.
- Edit prefill, duplicate-as-draft with a fresh tag, and delete cancellation checked with fixtures. No destructive confirmation was submitted.
- Manager access remains restricted on Compare, Users, Activity Log, Debts and the two livestock analytics routes.
- A browser set to Los Angeles at 25 October 23:30 UTC defaults the form and calendar to 26 October in Lagos.
- Core text contrast pairings measured in the browser: light minimum 6.05:1; dark minimum 6.88:1. Input boundaries measure 3.55:1 in light and 3.94:1 in dark; focus-ring pairings also exceed 3:1. This is a targeted engineering check, not a WCAG certification or a full screen-reader audit.

## Route coverage

Four-size checks below are generated from the actual browser report. The 43 audited routes are covered, alongside the three debt routes added since the audit.

| Route | 390 | 768 | 1366 | 1920 | Shared UI / scope |
|---|---|---|---|---|---|
| `/modules` | Pass | Pass | Pass | Pass | New module overview and stable loading |
| `/Dashboard` | Pass | Pass | Pass | Pass | Shared selectors, financial period, settlement/source scope, compact alerts |
| `/Greenhouses` | Pass | Pass | Pass | Pass | Shared shell, fields, dialog, tables, chart presentation where applicable |
| `/GreenhouseDailyLogs` | Pass | Pass | Pass | Pass | Coverage roster, activity sections, full-screen mobile entry |
| `/CropCycles` | Pass | Pass | Pass | Pass | Shared shell, fields, dialog, tables, chart presentation where applicable |
| `/Harvests` | Pass | Pass | Pass | Pass | Shared shell, fields, dialog, tables, chart presentation where applicable |
| `/Inventory` | Pass | Pass | Pass | Pass | Shared shell, fields, dialog, tables, chart presentation where applicable |
| `/NurseryBatches` | Pass | Pass | Pass | Pass | Shared shell, fields, dialog, tables, chart presentation where applicable |
| `/NurseryDailyLogs` | Pass | Pass | Pass | Pass | Shared shell, fields, dialog, tables, chart presentation where applicable |
| `/Incidents` | Pass | Pass | Pass | Pass | Shared shell, fields, dialog, tables, chart presentation where applicable |
| `/Treatments` | Pass | Pass | Pass | Pass | Shared shell, fields, dialog, tables, chart presentation where applicable |
| `/Sales` | Pass | Pass | Pass | Pass | Shared shell, fields, dialog, tables, chart presentation where applicable |
| `/Expenses` | Pass | Pass | Pass | Pass | Shared shell, fields, dialog, tables, chart presentation where applicable |
| `/Workers` | Pass | Pass | Pass | Pass | Shared shell, fields, dialog, tables, chart presentation where applicable |
| `/WorkerAttendance` | Pass | Pass | Pass | Pass | Shared shell, fields, dialog, tables, chart presentation where applicable |
| `/WorkerGrievances` | Pass | Pass | Pass | Pass | Shared shell, fields, dialog, tables, chart presentation where applicable |
| `/FarmCalendar` | Pass | Pass | Pass | Pass | Shared shell, fields, dialog, tables, chart presentation where applicable |
| `/Compare` | Pass | Pass | Pass | Pass | Shared plant/yield selectors, units, genuine rank order |
| `/UserManagement` | Pass | Pass | Pass | Pass | Shared shell, fields, dialog, tables, chart presentation where applicable |
| `/Settings` | Pass | Pass | Pass | Pass | Shared shell, fields, dialog, tables, chart presentation where applicable |
| `/GreenhouseDetail?id=gh1` | Pass | Pass | Pass | Pass | Shared shell, fields, dialog, tables, chart presentation where applicable |
| `/ActivityLog` | Pass | Pass | Pass | Pass | Shared shell, fields, dialog, tables, chart presentation where applicable |
| `/Debts` | Pass | Pass | Pass | Pass | Existing debt functionality on new shell/primitives |
| `/poultry` | Pass | Pass | Pass | Pass | Shared shell, fields, dialog, tables, chart presentation where applicable |
| `/poultry/houses` | Pass | Pass | Pass | Pass | Shared shell, fields, dialog, tables, chart presentation where applicable |
| `/poultry/flocks` | Pass | Pass | Pass | Pass | Shared shell, fields, dialog, tables, chart presentation where applicable |
| `/poultry/daily-logs` | Pass | Pass | Pass | Pass | Shared shell, fields, dialog, tables, chart presentation where applicable |
| `/poultry/feed-records` | Pass | Pass | Pass | Pass | Shared shell, fields, dialog, tables, chart presentation where applicable |
| `/poultry/health-records` | Pass | Pass | Pass | Pass | Shared shell, fields, dialog, tables, chart presentation where applicable |
| `/poultry/workers` | Pass | Pass | Pass | Pass | Shared shell, fields, dialog, tables, chart presentation where applicable |
| `/poultry/sales` | Pass | Pass | Pass | Pass | Shared shell, fields, dialog, tables, chart presentation where applicable |
| `/poultry/expenses` | Pass | Pass | Pass | Pass | Shared shell, fields, dialog, tables, chart presentation where applicable |
| `/poultry/analytics` | Pass | Pass | Pass | Pass | Scoped metrics, missing-value charts, data alternatives |
| `/poultry/debts` | Pass | Pass | Pass | Pass | Existing debt functionality on new shell/primitives |
| `/goats` | Pass | Pass | Pass | Pass | Shared shell, fields, dialog, tables, chart presentation where applicable |
| `/goats/pens` | Pass | Pass | Pass | Pass | Shared shell, fields, dialog, tables, chart presentation where applicable |
| `/goats/registry` | Pass | Pass | Pass | Pass | Shared shell, fields, dialog, tables, chart presentation where applicable |
| `/goats/breeding` | Pass | Pass | Pass | Pass | Shared shell, fields, dialog, tables, chart presentation where applicable |
| `/goats/health-records` | Pass | Pass | Pass | Pass | Shared shell, fields, dialog, tables, chart presentation where applicable |
| `/goats/weight-logs` | Pass | Pass | Pass | Pass | Shared shell, fields, dialog, tables, chart presentation where applicable |
| `/goats/feed-records` | Pass | Pass | Pass | Pass | Shared shell, fields, dialog, tables, chart presentation where applicable |
| `/goats/workers` | Pass | Pass | Pass | Pass | Shared shell, fields, dialog, tables, chart presentation where applicable |
| `/goats/sales` | Pass | Pass | Pass | Pass | Shared shell, fields, dialog, tables, chart presentation where applicable |
| `/goats/expenses` | Pass | Pass | Pass | Pass | Shared shell, fields, dialog, tables, chart presentation where applicable |
| `/goats/analytics` | Pass | Pass | Pass | Pass | Scoped metrics, missing-value charts, data alternatives |
| `/goats/debts` | Pass | Pass | Pass | Pass | Existing debt functionality on new shell/primitives |

## Form coverage

| Route | Surface | Labels / buttons | Focus / Escape | Width |
|---|---|---|---|---|
| `/Greenhouses` | Add Greenhouse | Pass | Pass | Pass |
| `/Greenhouses` | Manage Blocks | Pass | Pass | Pass |
| `/GreenhouseDailyLogs` | Add Daily Log | Pass | Pass | Pass |
| `/CropCycles` | New Cycle | Pass | Pass | Pass |
| `/CropCycles` | Manage Crops | Pass | Pass | Pass |
| `/Harvests` | Log Harvest & Sale | Pass | Pass | Pass |
| `/Harvests` | Manage Grades | Pass | Pass | Pass |
| `/Inventory` | Add Item | Pass | Pass | Pass |
| `/NurseryBatches` | Add Batch | Pass | Pass | Pass |
| `/NurseryDailyLogs` | Add Daily Log | Pass | Pass | Pass |
| `/Incidents` | Log Incident | Pass | Pass | Pass |
| `/Treatments` | Log Response | Pass | Pass | Pass |
| `/Workers` | Add Worker | Pass | Pass | Pass |
| `/Workers` | Manage Roles | Pass | Pass | Pass |
| `/WorkerAttendance` | Add Attendance | Pass | Pass | Pass |
| `/WorkerAttendance` | Daily Sheet | Pass | Pass | Pass |
| `/WorkerGrievances` | Log Grievance | Pass | Pass | Pass |
| `/FarmCalendar` | Add Event | Pass | Pass | Pass |
| `/UserManagement` | Create User | Pass | Pass | Pass |
| `/Sales` | Record Sale | Pass | Pass | Pass |
| `/Expenses` | Add Expense | Pass | Pass | Pass |
| `/Debts` | Add debt | Pass | Pass | Pass |
| `/poultry/houses` | Add Poultry House | Pass | Pass | Pass |
| `/poultry/flocks` | Add Flock | Pass | Pass | Pass |
| `/poultry/daily-logs` | Add Daily Log | Pass | Pass | Pass |
| `/poultry/feed-records` | Add Feed | Pass | Pass | Pass |
| `/poultry/health-records` | Add Health | Pass | Pass | Pass |
| `/poultry/workers` | Add Worker | Pass | Pass | Pass |
| `/poultry/sales` | Add Sale | Pass | Pass | Pass |
| `/poultry/expenses` | Add Expense | Pass | Pass | Pass |
| `/goats/pens` | Add Pen | Pass | Pass | Pass |
| `/goats/registry` | Add Goat | Pass | Pass | Pass |
| `/goats/breeding` | Add Breeding | Pass | Pass | Pass |
| `/goats/health-records` | Add Health | Pass | Pass | Pass |
| `/goats/weight-logs` | Add Weight | Pass | Pass | Pass |
| `/goats/feed-records` | Add Pen Feed | Pass | Pass | Pass |
| `/goats/workers` | Add Worker | Pass | Pass | Pass |
| `/goats/sales` | Add Sale | Pass | Pass | Pass |
| `/goats/expenses` | Add Expense | Pass | Pass | Pass |

## Reproduce locally

```bash
npm run test:ui
npm run test:debt
npm run lint
npm run typecheck
npm run build
# Requires a local Playwright installation, or PLAYWRIGHT_MODULE pointing at it:
npm run test:ui:visual
npm run test:ui:forms
npm run test:ui:quality
```

Browser tools start Vite on ports 55442–55444. Every `/api/` request is intercepted regardless of host; fixture mode rejects writes, and the save-error test supplies its own controlled rejection. These checks do not connect to, seed, reset, or migrate a real farm database. Full real-service save/duplicate/delete persistence should be exercised in an owner-approved staging environment before release.
