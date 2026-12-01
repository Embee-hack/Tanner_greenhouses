# Tanner: individual prototype page layouts

This pass addresses the mismatch between the supplied prototype and the previous shared-style update. Reference: `/Users/mac/Downloads/Tanner_Interactive_Prototype (2).html`, including its workflow-specific third style/script blocks and the four supplied screenshots.

The prototype supplies visual design and layout. Its sample records, hardcoded administrator identity, October snapshot claims, local-only record saves, account placeholders and hosting controls were not imported. Existing farm operations continue to use their current APIs and server permissions.

## Read-only record inspection and deliberate editing

Opening an existing record now shows a read-only information view before any form. Shared summaries omit empty fields and unresolved internal IDs, preserve recorded zero values, and show complete daily-care details with units. Rich worker, incident and response views retain their photos, grouping and linked history. Inventory, attendance, calendar, deep links and all three farm spaces follow the same information-first pattern. Explicit Edit actions open the full existing forms; creation and adjustment actions remain direct.

Save Changes uses a shared comparison against the original form state. It starts disabled, enables after a value changes, and disables again when values are restored. Numeric input strings compare consistently with loaded numeric values. Independent crop/variety editors keep separate baselines. Form submission and custom Enter shortcuts are guarded when unchanged. Action menus and checkboxes do not trigger a second underlying card dialog.

Fixture-backed browser checks cover 31 record flows, information-first deep links, calendar inspection/editing, change/revert behavior and one successful simulated update. Inspection and cancelled edits make no API writes. Large-text information dialogs fit phone/desktop layouts in both themes. Additional checks pass for 39 creation forms, 14 UI quality checks (including restricted routes), 12 prototype workflows, semantic colors and grouped journals. No production database writes or permission changes are part of this update.

[Information view, desktop](assets/record-info-desktop.png) · [Information view, phone and dark theme](assets/record-info-mobile-dark.png).

## Compact journals grouped by date

Daily operations and nursery care journals now share `DailyJournal`: one raised section per date with date/entry count (and house count for daily operations), shared desktop column headings, compact selectable rows and independent existing record actions. Per-entry date blocks and shadows are removed. Empty-care entries use one concise message; populated rows retain irrigation, nutrition/fertigation, spray-product names/dosages and existing legacy care summaries. Truncated previews retain full-value titles and entry forms.

Journal pagination uses complete dates (3/7/14/30 dates per page), keeping a day's entries together even above the old 25-record page limit. Dates default newest first, can be reversed, and identity sorting works within date. Counts reflect the filtered rows. Search, page-level filters, CSV exports, the historical table view, house-round entry shortcuts and opening/edit/delete callbacks are preserved. Date groups remain open.

Browser checks pass for a 40-entry fixture with 30 entries on one date, date headers/counts, whole-date pagination, old/new sorting, search, mouse/keyboard/menu interactions, table switching and compact layouts with Large text in light/dark at 390/1440 widths. Targeted nursery label/nutrition/entry/menu checks pass. Lint, type checking and build pass.

[Desktop](assets/grouped-journal-desktop.png) · [Phone, Large text](assets/grouped-journal-mobile.png).

## Distinct farm-space colors

Greenhouse retains a green identity; Poultry uses blue/navy; Goat Farm uses warm plum. The shared shell sets a workspace attribute on the document root so mobile navigation and portalled forms/menus inherit the same accent tokens as desktop pages. Cleanup removes those tokens when leaving a workspace. Identity colors cover sidebar backgrounds, captions, active navigation, brand marks/icons, workspace selectors, primary actions, farm-section pills, chart primary series and selected animal/flock surfaces. Hardcoded green livestock selection/decorative surfaces are replaced with workspace accents. Semantic danger/warning/success/information statuses remain independent.

Browser checks cover all three spaces in light/dark mode, sidebar/active-link/primary-action contrast, mobile drawers, selected livestock surfaces, subpage identity and leaving a workspace. Each sidebar has a distinct background. The shared shell keeps the prior Large-text proportions. Lint, type checking and build pass.

[Poultry](assets/poultry-module-colors.png) · [Goat Farm](assets/goats-module-colors.png).

## Large-text sidebar proportions

The sidebar expands to 304px on desktop at Large reading size instead of squeezing enlarged labels into the 244px Standard width. The brand uses a single-line “Farm operations” descriptor with restrained tracking. The workspace selector has a shorter “Workspace” caption, a separate section name, and fixed icon/arrow space. The footer uses a name row with a small avatar, followed by full-width context and farm-summary rows, avoiding the old narrow multi-line column. Text still scales with the reading preference; long names wrap and are retained in full. The mobile drawer remains viewport-bounded and navigation keeps its own scroll area.

An empty notification provider/viewport was intercepting mobile menu taps. Both containers now ignore pointer events while actual toast cards retain their existing interactive behavior.

Nine fixture-backed sidebar layouts pass across Greenhouse/Poultry/Goat Farm at 390/1024/1440 widths with Large text, including single-line brand/selector captions, compact footer, usable navigation scroll space, selector access and long farm names. Lint, type checking and build pass.

## Summary and filter placement correction

Essential summaries and controls are no longer placed after the record workspace inside “Reporting & additional filters” disclosures. Crop cycles, nursery batches, nursery daily logs, greenhouse daily logs, incidents, attendance and worker issues now render their existing summaries/filters openly between the header/error state and records. Sales and Expenses render their filters, summaries and charts openly above records, with clearly headed daily grouped reports below. Existing filtering state, actions, grouping and financial permission conditions are retained. Exact chart-data disclosures and individual daily report/form accordions still serve their original detailed-content purpose.

`npm run test:ui:reports` passes on all nine affected routes: Summary and filters is outside any details element and precedes the workspace in DOM order; mobile/desktop Large text stays contained; daily-log date filtering still updates records. No runtime errors. Lint, type checking and build pass.

## Current treatment: depth and softer color — 27 October 2026

The latest direction softens the earlier saturated palette. `src/surfaces.css`, loaded after the semantic stylesheet, supplies shared elevation tokens and light/dark treatments for structural panels, workflow cards, form sections, native and custom controls, dialogs and menus across all modules. Structural border space is retained but transparent, preventing layout shifts. Thin table/section separators remain for scanning. Form fields use subtle shadows; keyboard focus and invalid-state outlines remain explicit. Forced-colors mode restores system-color boundaries. Compact greenhouse cards and reading-size preferences are unchanged.

Statuses retain red/blue/yellow/green meanings with lighter fills and darker readable text. Dark mode uses subdued fills with lighter text. Primary actions retain sufficient text contrast. Overview selection uses its Selected marker plus raised depth instead of a colored outline; the legend is updated accordingly.

Validation: eight route checks across greenhouse/poultry/goat/debt/settings areas, daily-log dialog controls/sections at phone/desktop widths with Large text in both themes, 56 contrast samples across badges and column headers, six existing semantic/action checks, and twelve Overview/navigation checks pass. Lint, type checking and production build pass. No API writes are permitted by these fixtures.

[Daily-log form](assets/soft-surfaces-daily-log.png) · [Dark phone form](assets/soft-surfaces-daily-log-mobile-dark.png) · [Softer status board](assets/soft-status-board.png).

## Semantic color update — 27 October 2026

The latest user direction replaces the prototype’s muted status palette with saturated semantic colors. Shared badges normalize status values and retain text/icons: red for open problems, high/critical severity, overdue/unpaid and unavailable stock; green for resolved/completed, present, paid and available; blue for progress, monitoring and information; yellow for caution, medium severity, partial payment and low stock; gray for secondary/unknown states. Primary actions and active navigation are blue; destructive actions are red. Metric colors follow their meaning rather than card position. Decorative farm artwork remains separate from status indicators.

Worker issue/incident boards now have red, blue and green column headings, counts across the full filtered set and a separate shown-on-page count. Inventory correctly calls for restocking when items are out of stock. Generic record details use a globally styled, responsive field grid that works in modal portals, with status/severity near the top and visible Edit/Delete buttons connected to existing callbacks and confirmations. Existing column visibility and server permissions are unchanged.

Previews: [Light board](assets/semantic-issues-light.png) · [Dark board](assets/semantic-issues-dark.png) · [Details](assets/semantic-issue-details.png) · [Mobile details](assets/semantic-issue-details-mobile.png) · [Inventory](assets/semantic-inventory.png).

Validation: six targeted semantic/layout/action checks, 56 badge/column contrast samples at or above 4.5:1 across both themes, 21 page workflow checks, 39 form checks, and 14 quality checks including six manager restrictions pass. Lint, type checking and production build pass. [Color report](semantic-colors.json).

### Greenhouse explorer legend

House art and borders now show recorded unresolved incidents: red when any active incident is high/critical, yellow for other/unrated active incidents, green when none are recorded. The existing incident-active definition and single-/multi-house links are preserved. A blue outline plus a Selected marker independently identifies the inspected house; hover does not change the status color. The visible legend explains these meanings in every metric view; Plants/Yield change the numbers only. Colors do not assert crop health. Block letter markers now correctly use the block identifier. Nearby high-priority alerts use red consistently, and hidden chart tooltips no longer stretch the page after mobile resizing.

The Overview uses the explorer as its only greenhouse browser: the duplicate Active greenhouse overview cards were removed because their plant count, active-cycle yield, source and detail navigation are already available in the explorer. The selected-house card now sizes to its content, aligns at the top and stays in view while browsing on desktop. It uses a small header illustration, clear status/crop information, the same production figures and source, the existing detail link, and a crop-cycle shortcut when no active cycle exists. Mobile uses normal document flow. The redundant section is absent and the compact card height/metrics/navigation are browser-checked.

[Explorer](assets/greenhouse-explorer-desktop.png) · [Dark](assets/greenhouse-explorer-dark.png) · [Mobile Large text](assets/greenhouse-explorer-mobile.png). Eleven explorer/navigation checks pass, including critical/high/unknown severity, resolved-incident exclusion, shared-house incident links, selected-house styling, metric switching, filtering, detail navigation, dark mode and mobile containment. Lint, type checking and build pass.

### Consolidated dashboard attention

The Overview now has one Needs attention panel. The duplicate Work needing attention incident list was removed; upcoming calendar work remains as a separate subsection inside the panel, with calendar navigation. Each unresolved incident appears once, including low/unrated incidents and multi-house links. All recorded severities are preserved (High no longer becomes Critical; Medium no longer becomes High). Alert counts cover the full generated list, with expansion instead of silently capping it at eight. Incident rows link to the existing detail view. Hiding an alert is local to this visit and does not resolve its record. Incident age alone no longer produces an overdue-follow-up claim. Stock/performance alerts and the existing administrator-only expense alert remain available.

Twelve fixture-backed browser checks pass, including the consolidated panel, correct severity, shared-house context, resolved exclusion, detail links, dismissal, calendar retention and existing explorer/navigation checks. Lint, type checking and production build pass.

### Greenhouse directory and detail charts

The directory shares `greenhouseIssueState` with the Overview: red high/critical active incidents, yellow other/unrated active incidents, green no recorded unresolved incidents. Both single-house and multi-house incident associations count; resolved incidents do not. A failed incident fetch produces an unavailable state rather than green cards. Operational status stays separate. Block names are large headings with a compact identifier, secondary code, area/capacity and house/review counts. Names/notes remain secondary to house codes, issue state and metrics. Existing block and house management actions remain connected. Directory cards now use a compact 250px minimum grid (four columns where space permits), smaller illustrations, tighter spacing and concise issue captions. Repeated block names are omitted from cards while custom house names remain visible. Reading-size scaling and existing status/edit/detail actions are preserved.

Detail harvest/revenue/population charts have taller plotting areas, compact numeric ticks, short month labels with collision avoidance and edge padding, and units above the plot instead of rotated labels colliding with ticks. Gridlines are neutral. Revenue axis values, tooltips and the exact-value table follow the selected display currency. Chart data and administrator visibility are preserved.

`npm run test:ui:greenhouses` passes with blocked API writes: directory severity/shared-house colors, legend, edit prefill, detail navigation, million-value currency ticks, no label overlaps and responsive chart sizing at 390/1440 widths with Large reading size in both themes. The twelve existing explorer/navigation checks also pass. [Directory](assets/greenhouse-directory.png) · [Phone revenue chart, Large text](assets/greenhouse-revenue-mobile.png).

The Harvest & sales monthly-volume chart uses the same shared tick formatting as greenhouse details: no rotated axis title, compact values, short month labels, neutral horizontal gridlines, taller responsive plot and bounded bar widths. Full kilogram values remain in tooltips and the expandable data table. Eight-month fixture checks pass at 390/1440 widths with Large text in light/dark themes, including label spacing and chart/page containment. [Phone chart](assets/harvest-chart-mobile.png).

Nursery journal entries now use the date-based label “Nursery care log” instead of the generic identity fallback that exposed a raw greenhouse reference. Nursery nutrients/fungicide/activity fields are read from their actual saved fields. Journal cards (including daily operations) have a full-area native open button with visible keyboard focus; explicit entry/action-menu controls remain above it. Existing opening callbacks are preserved. Targeted nursery browser checks pass for whole-card clicks, Enter/Space, Full entry, independent menus, readable identity and saved nutrient display. Lint/type checking/build pass. The broader layout run reached an unrelated Settings Save changes button timeout; it is not reported as a full pass. [Nursery journal](assets/nursery-journal.png).

## The four requested examples

| Page | Implemented layout | Preview |
|---|---|---|
| Inventory | Store-room banner, category counts, illustrated shelves, stock state, item details, adjustment and management menus, workspace/table views, filtered CSV | [Desktop](assets/inventory.png) · [Phone](assets/inventory-mobile.png) |
| Crop cycles | Planting banner, variety sections, planting/status/history timeline rows, recorded plant counts, inspect/edit and existing cycle actions | [Desktop](assets/crop-cycles.png) |
| Nursery batches | Nursery banner, tray illustrations driven by real tray counts, seed/tray totals, destinations and existing batch actions | [Desktop](assets/nursery-batches.png) |
| Settings | Left section navigation, identity/region editor, appearance choices, notifications, defaults, catalogues, access, exports, save/discard | [Desktop](assets/settings.png) · [Phone](assets/settings-mobile.png) |

Images use anonymous fixture records. Their counts differ from the real farm and the prototype’s snapshot.

## Other record layouts

- Daily operations: dated house-round picker, preselected house/date entry and the field journal. Nursery logs use the care journal. Poultry production now uses the prototype’s egg-total strip, dated collection chart, and compact flock metrics with recorded eggs, feed, losses and temperature. [Preview](assets/poultry-production.png).
- Incidents and worker issues: open/in-progress/resolved boards with severity, date, review and existing record actions. [Preview](assets/incidents.png).
- Responses: explanatory care sidebar and chronological response papers, with the existing details, edits and follow-up actions.
- Sales and expenses, across all sections: filtered-scope value/mix panels and dated ledgers. Detailed charts, date filters, grouped reports and bulk actions remain available.
- Workers, across all sections: role sidebar and people directory. Existing worker details, photo management, employment fields and role tools remain connected.
- Attendance: daily date cards and date input, present/absent/other totals across the selected day, compact worker rows, check-in times, entry details and existing edit/delete actions. Mark daily sheet opens the existing sheet for the selected date. Search, status filters, pagination, historical table and CSV remain available. Choosing a date outside the current reporting window expands that window and fetches records. [Desktop](assets/attendance.png) · [Phone](assets/attendance-mobile.png).
- Users: admin/manager account panels, account review, profile-photo upload and existing access actions. [Preview](assets/users-access.png).
- Poultry houses and pens: illustrated space/capacity cards. Flocks use illustrated production-batch cards.
- Goat registry: pen sections and the prototype’s animal artwork, lifecycle, registry weight, query search and management actions. [Preview](assets/goat-registry.png).
- Breeding: pairing, mating/expected/actual dates and outcome records. [Preview](assets/breeding.png).
- Health: clinical/preventive care columns; feed: delivery cards with destination, dated quantity, recorded unit and cost; weights: dated animal growth cards and observations.
- Harvests: harvest desk and lot rows, recorded weights and sale values with existing graded entry and payment controls.
- Activity: chronological human-readable events with search, CSV and existing source-record links.
- Dashboards, detail pages, calendar, comparison, analytics and debts retain their data-backed functions on the matching shared visual system. Greenhouse details include an illustrated passport. The prototype’s greenhouse/bird/goat SVG paths are reused as static JSX.

Shared changes include matching canvas/primary/border colours, typography, eyebrow labels, spacing, rounded surfaces, workspace/table controls, the two main greenhouse navigation groups, and account identity. Currency and debt shortcuts are available in the account menu. Header appearance, notifications, search, page guidance and mobile navigation remain functional.

## Settings behavior

Profile/display preferences are saved on the current device, as in the prototype; they do not claim to rename server records. Appearance, density, reading size, notification-bell visibility, the preferred farm-section shortcut and the initial workspace/table view have connected effects. Theme and reading size preview immediately. Large reading size scales app typography by 25% and enforces a 16px minimum for smaller text, including navigation, headings, labels, tables, forms, menus, dialogs and chart labels, while preserving the type hierarchy; Discard or leaving Settings restores saved preferences. Save and Discard are checked, including persistence after reload. Location/region is a country dropdown. Reporting currency is a dropdown connected to the existing currency provider and exchange-rate error handling; the saved currency survives reload. Timezone, weight and area are dropdowns listing the currently supported Lagos/kg/m² values; unsupported conversion choices are not offered. Farm dates remain Africa/Lagos and entry currency/units retain their existing meaning. Catalogues and account changes open the real existing managers. Export preferences downloads browser preferences, not a database backup. Existing setup readiness and help are in Setup & help.

## Validation

- `npm run lint`, `npm run typecheck`, `npm run build`, `git diff --check`: pass.
- Six UI metric/date tests and four debt arithmetic/report tests: pass.
- 46 routes × four widths (390, 768, 1366, 1920): 184 snapshots, no page overflow, error banners or runtime exceptions. [Machine report](routes.json).
- 39 forms: field/button naming, focus containment/restoration, required/error states, rejected-input retention, single in-flight submission, multi-product spraying, mobile switching and effective 200% viewport checks pass. [Machine report](forms.json).
- 14 quality checks: core light/dark contrast, dates, currencies, details, paging, edit/duplicate/delete cancellation and six restricted manager routes pass. [Machine report](quality.json).
- 21 page-workspace checks: inventory categories/attention/table/filtered CSV; cycle and batch inspection; tray counts; preselected daily-round entry; dedicated layouts; Settings discard, persistence, shared theme and table default; six mobile pages; immediate theme and reading-size previews, save/discard/navigation restoration; daily attendance totals across pagination, date selection, empty dates, details and preselected daily-sheet forms; poultry production chart and metrics. [Machine report](page-workflows.json).
- Eight explorer/search/navigation checks passed during this pass. [Machine report](navigation-workflows.json).
- Ten finance API integration tests passed against the isolated test PostgreSQL cluster.
- Real browser persistence passed against that isolated database: customer creation, opening balances, payments, statement downloads, credit harvest with linked debt, goat create/edit/delete and flock create/edit/delete through the new workspaces, module debt routes and mobile aging table. No app/production database was changed.

Financial admin checks remain in place. An optional proposal to change financial visibility based on displayed columns was rejected by automatic approval review and was not applied. The design work proceeded without that refactor.

These checks cover the stated behaviors; they are not exhaustive verification of every input or a full accessibility certification. Existing accounting/lifecycle definitions and limitations remain documented in [the audit review](../ui-review/README.md). Nothing was deployed.

## App-wide reading size verification

`npm run test:ui:reading` clicks the actual Appearance reading-size control and checks the 16px minimum on every text element there, then compares Standard and Large computed font sizes across all 46 routes at 390 and 1366 pixels, plus portalled entry dialogs and account menus. All 96 checks and 7,622 text measurements pass against the existing app server, with no page/main overflow or runtime errors. [Machine report](reading-size.json). Font sizes are relative directly in the source CSS and Tailwind classes, so an existing development server does not depend on reloading a custom PostCSS conversion plugin. The typography checks also run against an existing server using `UI_BASE_URL=http://localhost:5173`. The 21 page-workflow checks also pass, including preview, save, discard, navigation restoration, regional dropdown controls and country/currency persistence.

## Run checks

```sh
npm run test:ui
npm run test:debt
npm run test:ui:visual
npm run test:ui:forms
npm run test:ui:quality
npm run test:ui:prototype
npm run test:ui:layouts
npm run test:ui:reading
npm run test:ui:colors
```

Browser scripts require Playwright/Chromium; `PLAYWRIGHT_MODULE` can point to an installed module. Persistence checks additionally require `DEBT_TEST_DATABASE_URL` pointing to an isolated database with the current schema. Run `test:debt:integration` and `test:debt:browser` sequentially because they share a test API port.
