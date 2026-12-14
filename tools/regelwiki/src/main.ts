// Updates the local copy of the regelwiki: DATABASE_URL=... node tools/regelwiki/src/main.ts [--refetch]
import { connect, runMigrations } from "@dsabot/db";
import { crawl, formatReport } from "./crawl.ts";
import { DEFAULT_BASE } from "./parse.ts";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL needs to be defined to connect to a PostgreSQL");
  process.exit(1);
}
const { db, pool } = connect(url);
try {
  await runMigrations(db);
  const report = await crawl(db, {
    base: process.env.REGELWIKI_BASE || DEFAULT_BASE,
    refetch: process.argv.includes("--refetch"),
  });
  console.log(`\n${formatReport(report)}`);
} finally {
  await pool.end();
}
