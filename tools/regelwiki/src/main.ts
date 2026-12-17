import { connect, runMigrations } from "@dsabot/db";
import { crawl, reparse } from "./crawl.ts";
import { formatReport } from "./report.ts";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL needs to be defined to connect to a PostgreSQL");
  process.exit(1);
}
const { db, pool } = connect(url);
try {
  await runMigrations(db);
  console.log(formatReport(await (process.argv.includes("--reparse") ? reparse(db) : crawl(db))));
} finally {
  await pool.end();
}
