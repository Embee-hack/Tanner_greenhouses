const { execFileSync } = require("node:child_process");
const { createHash } = require("node:crypto");
const { readFileSync } = require("node:fs");
const { PrismaClient } = require("@prisma/client");

const baseline = [
  "0_tanner_core",
  "20260312120000_add_farm_modules",
  "20260522120000_add_expense_payment_method",
];
const prisma = (...args) => execFileSync("node_modules/.bin/prisma", args, { stdio: "inherit" });

async function migrate() {
  if (process.env.MIGRATION_DATABASE_URL) process.env.DATABASE_URL = process.env.MIGRATION_DATABASE_URL;
  const db = new PrismaClient();
  let missing;
  let populated;
  try {
    const [state] = await db.$queryRaw`
      SELECT to_regclass(format('%I._prisma_migrations', current_schema())) IS NOT NULL AS tracked,
             EXISTS (SELECT FROM information_schema.tables WHERE table_schema = current_schema()
                     AND table_name <> '_prisma_migrations') AS populated`;
    populated = state.populated;
    const rows = state.tracked
      ? await db.$queryRaw`SELECT migration_name, checksum, finished_at FROM "_prisma_migrations" WHERE rolled_back_at IS NULL`
      : [];
    for (const row of rows) {
      if (!row.finished_at) throw new Error("Resolve the unfinished migration: " + row.migration_name);
      if (!/^[\w.-]+$/.test(row.migration_name)) throw new Error("Unexpected migration name in database");
      const sql = readFileSync("prisma/migrations/" + row.migration_name + "/migration.sql");
      if (createHash("sha256").update(sql).digest("hex") !== row.checksum)
        throw new Error("Applied migration differs from Git: " + row.migration_name);
    }
    missing = baseline.filter(name => !rows.some(row => row.migration_name === name));
  } finally {
    await db.$disconnect();
  }

  if (populated && missing.length) {
    // This immutable schema is packaged from the release that ran before migration tracking.
    // A difference stops deployment before any baseline marker is written.
    prisma("migrate", "diff", "--from-schema-datasource", "prisma/schema.prisma",
      "--to-schema-datamodel", "prisma/droplet-baseline.prisma", "--exit-code");
    for (const name of missing) prisma("migrate", "resolve", "--applied", name);
  }
  prisma("migrate", "deploy");
}

migrate().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
