# Tanner Farm Management — work summary

**Review period: April 1–November 15, 2026. Prepared November 15, 2026, using Africa/Lagos dates.**

The available Git history records 17 commits by Embee-hack during this period. The work expanded the greenhouse application into a three-module farm management platform and added workforce, nursery, daily operations, harvest/sales and configuration capabilities. This report describes the changes evidenced by the code; it does not establish production deployment or client acceptance.

The latest recorded commit is September 18, 2026. No commits appear in August or from September 19 through November 15 in the available branches. Substantial additional work is present locally and is listed separately because its dates and delivery status cannot be established from Git history.

**Recorded deliverables**

1. **Poultry management — April 1–2.** Added poultry houses and flocks; daily egg production, mortality/culling, feed and water recording; feed and health records; farm workers; sales and expenses. Added a dashboard and analytics covering production, bird estimates, mortality, feed, revenue, expenses and flock performance. Built the supporting database tables, APIs, validation and record forms. Evidence: `fc69912`, `34b816e`.

2. **Goat farm management — April 1–2.** Added pens and an individual goat registry; breeding and kidding records; health, weight and feed logs; workers; sales and expenses. Added dashboards and analytics for herd composition, registrations, births, weights, breeding and financial trends. Integrated both livestock modules through a module selector and shared application infrastructure. Evidence: `fc69912`, `34b816e`.

3. **Worker attendance and assignments — April 3–26.** Added individual attendance entry and a daily sheet for multiple workers; present, late, absent, off-day, leave and excused statuses; check-in/out times, house assignments and notes. Added worker issue links, improved profiles/photo handling, and enabled assignment to multiple greenhouses, nursery duties and blocks. Added focused data-loading endpoints and date-window attendance queries. Evidence: `6341ebb`, `5cf7545`, `cc096d7`.

4. **Worker grievance management — April 3.** Added worker-linked issue records with categories, severity, surcharge amount, description, investigation/resolution/waiver status, resolution notes and dates. Connected issues to attendance views and added record duplication. Surcharge recording does not establish a payroll deduction system. Evidence: `6341ebb`, `c239aa4`.

5. **Nursery management — April 13–26.** Added seed batches with crop/variety, seed counts, tray usage, destination greenhouse, planting/transplant dates and active/transplanted/discarded states. Added daily nursery irrigation, fertigation, application and activity logs, filters, summaries and activity/notification integration. Later changed daily logging from per-house records to one nursery-wide entry per date; batch destination houses remain. Evidence: `d45b7b9`, `cc096d7`.

6. **Greenhouse daily operations — April 26–May 25.** Added daily irrigation/fertigation intervals, duration/timing, chemical applications and activity notes, with greenhouse/date filters and daily summary cards. Extended the logs with fertilizer name, quantity, unit and application method. Rebuilt spraying as a combined activity with multiple products, categories, dosage/units, crop, purpose, method, water volume and notes, retaining handling for earlier records. Evidence: `cc096d7`, `85c9fa4`, `3f0e0c4`.

7. **Incident and response management — April 3–14.** Expanded incident reports with issue type, headline, affected plant scope, cause, affected component and damage/symptoms. Added detail inspection, linked response history and status actions. Enabled recording across one, selected or all active houses, grouped incident/response updates, date filtering and sorting. Improved corrective, preventive, inspection and repair response entry. Evidence: `6341ebb`, `04e4844`, `fc0c670`, `c239aa4`, `5cf7545`.

8. **Combined harvest and sales entry — May 21.** Merged harvest and grade sales recording into one workflow: buyer, crop/variety, harvested quantity, quantity sold and price per grade. Added calculated sold quantity, revenue and unsold quantity. Linked sales records are created, updated or removed alongside edits to the harvest. This committed version uses frontend coordination; later transaction/credit protections belong to the uncommitted work below. Evidence: `b9110ac`.

9. **Configurable harvest grades — September 18.** Extended the original A/B/C form with built-in D/E grades and a configurable grade catalog. Added grade creation, renaming, activation/deactivation, deletion controls, name validation and dynamically rendered quantity/price rows. Preserved saved historical grade rows and compatibility with earlier A/B/C records. Added access through Settings. Evidence: `6eba826`.

10. **Expense payment methods and monthly reporting — May 22–June 15.** Added cash/bank payment methods across greenhouse, poultry and goat expense records, including livestock database migration and validation. Added greenhouse monthly expense totals from the current filtered records, counts, leading category labels and an undated group, while preserving daily totals. Subsequently made monthly cards available to users who can open Expenses. Evidence: `85c9fa4`, `7678b4f`, `f7bfc91`.

11. **Settings, onboarding and help — April 2–July 21.** Added setup-readiness guidance and a Settings page with shortcuts to crop/variety catalogs, greenhouse blocks, worker roles, users and activity history. Added page-specific help and a searchable help directory grouped by app area. Refined readiness indicators, configuration shortcuts and the Settings layout in later updates. Evidence: `34b816e`, `b9110ac`, `ed30ba5`, `220c00f`.

12. **Usability, traceability, access and maintenance — April–May.** Applied a green visual theme across pages and shared controls; improved mobile layouts, header/account menus, table alignment, empty/error states and record actions. Added grouped sales/expense presentation, selection and duplication tools; record creator attribution; greenhouse block grouping and crop/variety management; improved edit/delete workflows and confirmation dialogs. Strengthened role-sensitive screens, restricted analytics/audit access, and protected worker salary fields server-side. Added consolidated dashboard/worker queries and clearer database-connection errors. The Environmental page was removed from route/navigation configuration during the April workflow rework. Evidence: the April 2–26 and May 21–22 commits detailed below. These supporting changes overlap the deliverables above and should be allocated once when pricing.

**Commit-by-commit record**

This table accounts for all 17 commits in the period. Original messages, author, line counts and file counts are retained in `commit-history.csv`; every changed file in every commit is listed in `file-change-evidence.csv`.

| Date | Commit | Changes evidenced in the diff |
|---|---|---|
| 2026-04-01 | `fc69912` | Added poultry and goat modules with dashboards, records, analytics, sales, expenses and workers; module selector and switching; dedicated database tables, API endpoints, validation, reusable record screens and sample-data seeding. |
| 2026-04-02 | `34b816e` | Improved dashboard and greenhouse summaries, setup readiness, empty/error states, login/password controls, navigation, calendar and operational screens. Applied role-sensitive dashboards, admin analytics/audit restrictions and server-side worker salary protection while enabling manager operational record entry. |
| 2026-04-03 | `6341ebb` | Added individual and daily-sheet attendance, check-in/out, status and worker issue links; grievance categories, severity, surcharges and resolution. Added greenhouse block and crop/variety catalog tools; improved crop-cycle, harvest, environment and response editing/deletion; user account editing/deletion and validation. |
| 2026-04-03 | `04e4844` | Expanded incident logging with headlines, cause/trigger, affected component and damage/symptom details, incident detail view, linked response history and status actions. |
| 2026-04-03 | `fc0c670` | Added incidents and responses across selected/all active houses, grouped updates, date filters, sorting and response inspection. Reworked sales and expenses into date groups with selection/bulk actions. Improved activity feed; removed the Environmental page from app navigation/route configuration. |
| 2026-04-03 | `c239aa4` | Added creator names to operational and finance records and activity presentation; improved multi-house incident/response grouping and related incident selection; added duplicate-entry actions for sales, expenses and grievances. |
| 2026-04-13 | `d45b7b9` | Added nursery batches with crop/variety, seeds, tray usage, destination house, planting/transplant dates and lifecycle status. Added daily nursery watering, fertigation, applications and activity logs, filters, summaries, greenhouse-detail integration and notification/activity integration. |
| 2026-04-14 | `5cf7545` | Added lighter worker/attendance bootstrap endpoints, date-window attendance queries and individual record fetching; worker detail/photo handling; block-grouped greenhouse presentation; attendance sheet loading improvements; deletion confirmations for calendar, inventory and workers; response form improvements. |
| 2026-04-26 | `cc096d7` | Added greenhouse daily logs for irrigation/fertigation intervals, timings, pesticide/fungicide applications and notes, with date/house filters and daily summaries. Added worker assignment to multiple houses, nursery and blocks. Changed nursery logs to a single nursery-wide entry per date. Improved header/account menu, mobile layout and table alignment. |
| 2026-05-21 | `b9110ac` | Combined harvest and sales entry with grade A/B/C harvested and sold quantities, prices, buyer, crop/variety, calculated revenue/unsold quantity and linked sales create/update/delete. Added Settings, setup checklist and page help, consolidated dashboard data loading, inventory purchase dates and optional greenhouse links. |
| 2026-05-21 | `ed30ba5` | Applied a green visual theme across app pages and shared controls, standardized record action menus, and rebuilt Settings around setup status, configuration tools and a searchable help directory. |
| 2026-05-22 | `85c9fa4` | Added cash/bank payment method to greenhouse, poultry and goat expenses, with schema/migration and validator updates. Added fertilizer name, quantity, unit and application method to greenhouse logs, revised module selection presentation and improved database-unavailable error reporting. |
| 2026-05-25 | `3f0e0c4` | Replaced separate pesticide/fungicide entry with combined spray activity supporting multiple products, categories, dosage/units, crop, purpose, application method, water volume and notes, with legacy record handling and spray summaries. |
| 2026-06-09 | `7678b4f` | Added monthly expense totals based on the current filtered records, record counts, leading category labels and an undated bucket, while retaining daily totals. |
| 2026-06-15 | `f7bfc91` | Made monthly expense summary cards visible to users who can access the Expenses page by removing the admin-only display condition. |
| 2026-07-21 | `220c00f` | Further improved Settings layout, launch-readiness presentation, configuration shortcuts and grouped page-help navigation. |
| 2026-09-18 | `6eba826` | Added default grades D/E and a configurable grade catalog with create, rename, activate/deactivate and delete controls; dynamic harvest/sales grade rows, duplicate-name validation, historical grade preservation, legacy A/B/C compatibility and a Settings shortcut. |

**Additional local work — confirm scope and delivery before billing**

The working folder contains 241 modified or untracked file entries at the start of this review, including review images and test results. These are separate from the committed totals. Existing local documentation labels some work October 26, but document headings and migration filenames are not reliable proof of when implementation occurred.

| Candidate deliverable | Evidence currently present | Status |
|---|---|---|
| Shared debt management | `server/finance/`, `src/pages/Debts.jsx`, finance components, Prisma schema/migration and integrations in livestock services and greenhouse API | Local implementation present; no matching commit or deployment verified |
| Credit transactions and debt reporting | Receivables/payables, customer/supplier records, payments and reversals, source-linked balances, audit history, due/overdue reminders, aging, CSV exports and statement generation | Local implementation present; runtime behavior not re-tested in this audit |
| New interface and workspace design | Shared shell, section switcher/search, illustrated greenhouse/livestock explorers, record workspaces, inventory/nursery/attendance/settings layouts, local fonts, appearance and reading preferences | Local implementation present; review documentation explicitly states nothing was deployed |
| Accessibility, dates and metrics | Shared field/dialog/table/chart components, farm-date and greenhouse-metric helpers, financial scope controls and regional options | Local changes present; acceptance and deployment unverified |
| Verification and review assets | `tests/`, `docs/ui-review/`, `docs/prototype-design-review/`, `docs/prototype-page-review/` with scripts, screenshots and stored reports | Existing evidence only; this audit did not rerun application tests |

The complete local inventory is in `uncommitted-file-inventory.csv`. Its file count includes supporting assets and must not be treated as a count of features. These files may represent additional commissioned work, work in progress or revisions; Git alone cannot determine which.

**Using this record for billing**

Use `billing-worksheet.csv` to record one price per agreed deliverable. Rows 01–12 cover committed work; U1–U3 hold uncommitted candidates separately. Amounts, currency, hours, rates, prior billing and acceptance fields are intentionally blank because the repository supplies none of them.

- For fixed fees, use the agreed fee for the accepted scope, account for any agreed additions, then subtract amounts already invoiced for that scope.
- For hourly work, use documented billable hours multiplied by the agreed rate, then account for prior invoices. Commit timestamps do not establish working hours.
- Check the original agreement when distinguishing new scope from bug fixes, support and warranty corrections. The classification here describes the code changes; it does not establish a contractual entitlement to charge.
- Allocate shared APIs, database changes, design, testing and successive refinements once. Do not charge the same foundation under both modules or bill every redesign iteration as a new finished feature unless separately commissioned.
- Keep the September grade extension distinct from the May harvest/sales integration. Keep the newer local redesign distinct from the earlier committed green theme, while accounting for overlap.
- Match each invoiced item to client approval, a demonstration or release record, and previous invoices. Deployment, hosting, domains, data entry, meetings and training are not established by this Git review; add them only from separate records.

Suggested invoice description: “Development and enhancement of the Tanner Farm Management application, covering the agreed poultry/goat modules, workforce tools, nursery and greenhouse operations, harvest/sales integration, expense reporting and configuration improvements. Detailed scope and Git references attached.” Include only the services actually covered by that invoice.

**Review boundaries and evidence**

- Reviewed the locally available `main` and `origin/main` references. Both point to `6eba826`; no other local or remote-tracking branch was available. No remote fetch was performed, so newer remote-only work may exist.
- Used the pre-April baseline `e7cd042` (March 7, 2026) and reviewed the 17 subsequent commits through `6eba826`. Author and committer dates agree for these commits, and all are credited to Embee-hack. Attribution is based on Git metadata.
- Net baseline-to-September diff: **114 files changed, 18,883 inserted lines and 1,727 deleted lines**. The detailed evidence contains **273 file-change entries across commits**, including repeated edits to the same files. These measures describe code scope, not hours, quality, feature count or price.
- The module migration directory is named `20260312120000_add_farm_modules`, but it first appears in the April 1 commit reviewed here. This report uses commit evidence rather than its filename date.
- The app, authentication, database integration and original expense CRUD already existed before April. In particular, the March 7 baseline commit added full expense CRUD. They are not claimed as new April–November deliverables.
- No application files were changed, committed, deployed or tested as part of this review. Only this report and its accompanying CSV files were created. Source inspection supports the change descriptions; it is not a certification of runtime correctness, production availability or acceptance.
