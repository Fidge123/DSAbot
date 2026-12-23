import { splitMessage } from "@dsabot/app/messages";
import { connect, runMigrations } from "@dsabot/db";
import { Rest } from "@dsabot/e2e/rest";
import { crawl, reparse } from "./crawl.ts";
import { formatReport, formatWaybackReport } from "./report.ts";
import { archive, importHistory, loadCaptures, rememberRedirects } from "./wayback.ts";

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

const url = process.env.DATABASE_URL || fail("DATABASE_URL needs to be defined to connect to a PostgreSQL");
const channel = process.env.REGELWIKI_REPORT_CHANNEL;
const rest = channel ? new Rest(process.env.DISCORD_TOKEN || fail("REGELWIKI_REPORT_CHANNEL needs DISCORD_TOKEN")) : null;

const { db, pool } = connect(url);
try {
  await runMigrations(db);
  const wayback = process.argv.indexOf("--wayback");
  if (wayback !== -1) {
    const captures = await loadCaptures("regelwiki-captures.json");
    const source = await rememberRedirects("regelwiki-redirects.json", archive);
    console.log(formatWaybackReport(await importHistory(db, captures, source, process.argv[wayback + 1])));
  } else {
    const report = await (process.argv.includes("--reparse") ? reparse(db) : crawl(db));
    console.log(formatReport(report));
    if (channel && rest) for (const content of splitMessage(formatReport(report, 25))) await rest.send(channel, content);
  }
} finally {
  await pool.end();
}
