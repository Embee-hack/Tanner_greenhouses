The greenhouse module continues to use the legacy entity-based routes in `server/index.js`.

Financial writes for `SalesRecord`, `ExpenseRecord` and the combined `HarvestRecord`
workflow pass through `server/finance/router.js` before the generic entity handlers.
This keeps source records, grade sales, debt balances and payments in one database
transaction. Other greenhouse operations retain the existing entity CRUD behavior.
Poultry and goat modules continue to use dedicated Prisma-backed routers.
