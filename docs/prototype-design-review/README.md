# Prototype-inspired design review

Current page-specific implementation and screenshots: [Individual prototype page review](../prototype-page-review/README.md).

Implemented from the visual reference `Tanner_Interactive_Prototype (1).html`, supplied on 26 October 2026. The file was treated as a design guide. Its sample farm records, hardcoded identities, local-only save handlers, snapshot dates, and prototype notices were not imported into the app.

## Design

- Forest sidebar, sage active navigation, warm neutral canvas, white rounded panels, pastel summary cards, compact breadcrumbs, and the prototype’s lowercase wordmark.
- DM Sans and Manrope bundled locally, with their SIL Open Font License files in `public/fonts`. No runtime font service is required.
- Shared mobile navigation, persistent light/dark appearance, accessible forms, record menus, loading/error states, financial scope, currency display and debt reminders retained.
- Greenhouse explorer groups real records by block. Select a house, switch between open issues, plants and yield, filter by block, and open its existing detail screen. No open issues is explicitly distinguished from verified crop health.
- Goat and poultry explorers use dashboard reference records. Selection updates an inspector; Open navigates to the existing registry/flock directory with a query filter. Weight measurements retain their date; flock intake numbers are not represented as current stock.
- Greenhouse directory becomes illustrated cards; goat registry and flock directory add illustrated card/table views. Existing search, filters, sorting in table view, pagination, selection, edit, duplicate and delete workflows remain available.
- Header search supports multiword farm-section/page queries and Cmd/Ctrl K. It links to existing pages and hides admin-only entries for managers. Search covers pages; individual record search remains inside each directory.
- Help remains available in the workspace footer. Real account controls, notifications, currency and debt shortcuts remain in the header.

## Previews

- [Greenhouse dashboard](assets/greenhouse-desktop.png) · [phone](assets/greenhouse-mobile.png)
- [Goat dashboard](assets/goats-desktop.png) · [poultry dashboard](assets/poultry-desktop.png)
- [Goat registry](assets/goat-registry.png) · [greenhouse directory](assets/greenhouse-directory.png)
- [Farm sections](assets/farm-sections.png)

## Verification

- `npm run lint`, `npm run typecheck`, `npm run build`, and `git diff --check` passed.
- Six UI date/metric tests and four debt arithmetic/report tests passed.
- All 46 routes checked at 390×844, 768×1024, 1366×900 and 1920×1027: 184 checks, no page overflow, error banners or runtime exceptions. The checked dataset is anonymous and synthetic. Machine results: [routes.json](routes.json).
- 39 primary/configuration form surfaces checked, including labels, required fields, invalid/rejected input, prevention of duplicate in-flight submission, dialog focus/return focus, Escape, and mobile containment. [forms.json](forms.json).
- 14 additional quality checks passed, including currency failure handling, six manager-only route restrictions, edit/duplicate/delete cancellation, Lagos dates, and light/dark contrast. [quality.json](quality.json).
- Eight new workflow checks passed: explorer selections/metrics/block filters, detail links, keyboard search, cross-section navigation, record-query links, card/table switching, edit prefill, bundled fonts, mobile containment and permission-aware search. [prototype-workflows.json](prototype-workflows.json).
- Ten debt API integration tests passed against the isolated local PostgreSQL cluster on port 55439.
- Real browser persistence passed against that same isolated database: customer creation, opening balance, payment, statement file download/content, graded credit harvest and linked debt, goat create/edit/delete from cards, flock create/edit/delete from cards, module debt routes and mobile aging table. Only disposable test records were written. No app/production database was modified.

These checks cover the named behaviors; they are not a claim that every possible input, integration or full screen-reader workflow was exhaustively tested. Existing accounting and lifecycle limitations documented in [the audit review](../ui-review/README.md) still apply. No backend/schema changes were needed for this design pass, and nothing was deployed.

## Reproduce

```sh
npm run test:ui
npm run test:debt
npm run test:ui:visual
npm run test:ui:forms
npm run test:ui:quality
npm run test:ui:prototype
# Requires a disposable PostgreSQL database with the current schema:
DEBT_TEST_DATABASE_URL=postgresql://... npm run test:debt:integration
DEBT_TEST_DATABASE_URL=postgresql://... npm run test:debt:browser
```

Browser checks need Playwright/Chromium. `PLAYWRIGHT_MODULE` may point to an installed Playwright module. Fixture checks block API writes; persistence checks require the explicitly supplied disposable database. Integration and persistence browser suites both use API port 55440, so run those two suites sequentially.

Start the real app with `npm run dev:full` and open the Vite frontend URL (normally `http://localhost:5173`). Port 3001 is the API and has no homepage.
