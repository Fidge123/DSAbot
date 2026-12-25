import { setTimeout } from "node:timers/promises";
import { type Database, schema } from "@dsabot/db";
import { and, desc, eq, getTableColumns, gt, inArray, isNull, lt, or, type SQL, sql } from "drizzle-orm";
import type { PgColumn, PgTable } from "drizzle-orm/pg-core";
import { type DetailTable, type Entry, TABLES } from "./entries/entry.ts";
import type { Unparsed } from "./entries/page.ts";
import { readGameData } from "./gamedata.ts";
import { DEFAULT_BASE, type ParsedPage, parsePage, readText, sitemapUrls, textHash } from "./parse.ts";

const { regelwiki, regelwikiVersion, publikation } = schema;

type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

export type Fetch = (url: string) => Promise<string | null>;

export interface Page {
  title: string;
  url: string;
}

type StoredPage = Page & Pick<ParsedPage, "parents" | "html"> & { lastSeen: Date };

export interface CrawlReport {
  date: Date;
  pages: number;
  added: Page[];
  changed: Page[];
  removed: Page[] | null;
  failed: { url: string; error: string }[];
  fieldChanges: (Page & { field: string; before: string; after: string })[];
  unparsed: (Page & Unparsed)[];
}

const WDV = "Wege der Vereinigungen - ab 18 Jahre";
const TEMPLATE_DEMOS = [
  "accordion",
  "adipoli-images",
  "adipoli-gallery",
  "advanced-banner",
  "alert-box",
  "background-gradient",
  "background-ken-burns",
  "background-overlay-mask",
  "background-parallax",
  "background-slideshow",
  "background-video",
  "background-youtube-video",
  "buttons",
  "blockquote",
  "circle-progress",
  "circular-countdowns",
  "code",
  "columns",
  "contact-info",
  "counters",
  "custom-list",
  "dividers",
  "downloads",
  "flip-box",
  "flip-clock",
  "form",
  "google-trends",
  "galleries",
  "hover-box",
  "icon",
  "icon-box",
  "icon-list",
  "intense-images",
  "light-gallery",
  "notification",
  "promo-box",
  "qucik-facts",
  "slick-slider",
  "tables",
  "typography",
  "row-separator",
  "video-audio",
];
const HOLD_REMOVALS_FOR = 40 * 24 * 60 * 60 * 1000;
const PROGRESS_EVERY = 500;
const EXCLUDED = ["/", "/test_auswahl.html", "/test_detail.html", ...TEMPLATE_DEMOS.map((name) => `/${name}.html`)];

export const USER_AGENT = "DSAbot regelwiki crawler (+https://github.com/Fidge123/DSAbot)";

/** The wiki finds a dynamic page whatever the case, accents or trailing spaces of its query, so these lead to one page. */
function pageKey(url: string): string {
  const { origin, pathname, searchParams } = new URL(url);
  const query = [...searchParams].map(
    ([name, value]) => `${name}=${value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim()}`,
  );
  return `${origin}${pathname}?${query.join("&")}`;
}

export async function fetchPage(url: string): Promise<string | null> {
  await setTimeout(250);
  const response = await fetch(url, {
    headers: { "user-agent": USER_AGENT },
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`GET ${url}: ${response.status}`);
  if (!response.redirected) return response.text();
  // The wiki redirects an entry that no longer exists to its search.
  if (new URL(response.url).pathname === "/suche.html") return null;
  throw new Error(`GET ${url}: redirected to ${response.url}`);
}

function errorMessage(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  return (error.cause instanceof Error && error.cause.message) || error.message;
}

function format(value: unknown): string {
  if (Array.isArray(value)) return value.join(", ") || "–";
  if (typeof value === "boolean") return value ? "ja" : "nein";
  return value === null || value === undefined ? "–" : String(value);
}

function hasName({ table, values }: Entry, name: string): SQL | undefined {
  if (table === "zauber" || table === "liturgie") return and(eq(TABLES[table].art, values.art), eq(TABLES[table].name, name));
  return TABLES[table].url.isUnique ? undefined : eq(TABLES[table].name, name);
}

const rowText = (row: object) =>
  Object.entries(row)
    .filter(([key, value]) => value !== null && !["nr", "eintragId", "url"].includes(key))
    .map(([key, value]) => `${key} ${value}`)
    .join(" ");

function difference(rowsBefore: object[], rowsAfter: object[]): [before: string[], after: string[]] {
  const [before, after] = [rowsBefore.map(rowText), rowsAfter.map(rowText)];
  return [before.filter((row) => !after.includes(row)), after.filter((row) => !before.includes(row))];
}

async function saveDetails(tx: Transaction, id: number, details: Record<string, object[]>) {
  const differences: Record<string, ReturnType<typeof difference>> = {};
  for (const [name, rows] of Object.entries(details)) {
    const table: PgTable & { eintragId: PgColumn } = schema[name as DetailTable];
    const before = await tx.delete(table).where(eq(table.eintragId, id)).returning();
    const values = rows.map((row, i) => ({ ...row, eintragId: id, nr: i + 1 }));
    const after = values.length > 0 ? await tx.insert(table).values(values).returning() : [];
    differences[name] = difference(before, after);
  }
  return differences;
}

async function entriesOf(tx: Transaction, url: string) {
  const { rows } = await tx.execute<{ table: Entry["table"]; id: number; name: string }>(
    sql.join(
      Object.entries(TABLES).map(
        ([name, table]) =>
          sql`SELECT ${name}::text AS "table", ${table.id}, ${table.name} FROM ${table} WHERE ${table.url} = ${url}`,
      ),
      sql` UNION ALL `,
    ),
  );
  return rows;
}

async function storedEntry(tx: Transaction, entry: Entry, { title, url }: Page) {
  const table = TABLES[entry.table];
  const known: (Record<string, unknown> & { id: number; url: string; lastSeen: Date })[] = await tx
    .select({ ...getTableColumns(table), lastSeen: regelwiki.lastSeen })
    .from(table)
    .innerJoin(regelwiki, eq(regelwiki.url, table.url))
    .where(or(eq(table.url, url), hasName(entry, title)));
  return known.find((row) => row.url !== url) ?? known[0];
}

async function saveGameData(
  tx: Transaction,
  { title, url, parents, html, lastSeen }: StoredPage,
  report: CrawlReport,
  { reportUnparsed }: { reportUnparsed: boolean },
) {
  if (readText(html) === "") return;
  const { entry, publikationen, unparsed } = readGameData(url, title, parents, html);
  if (reportUnparsed) report.unparsed.push(...unparsed.map((u) => ({ title, url, ...u })));
  const reportChange = (field: string, before: unknown, after: unknown) => {
    if (format(before) !== format(after))
      report.fieldChanges.push({ title, url, field, before: format(before), after: format(after) });
  };

  const oldBooks = await tx.delete(publikation).where(eq(publikation.url, url)).returning();
  const books = publikationen.map((p) => ({ ...p, url }));
  if (books.length > 0) await tx.insert(publikation).values(books).onConflictDoNothing();
  if (oldBooks.length > 0) reportChange("publikation", ...difference(oldBooks, books));

  const before = entry && (await storedEntry(tx, entry, { title, url }));
  const current = before && before.lastSeen > lastSeen ? null : entry;
  for (const { table, id, name } of await entriesOf(tx, url)) {
    if (table === current?.table && id === before?.id) continue;
    await tx.delete(TABLES[table]).where(eq(TABLES[table].id, id));
    if (table === current?.table) reportChange("name", name, title);
    else reportChange("Tabelle", table, current?.table);
  }
  if (!current) return;

  const { table: tableName, values: columns, ...details } = current;
  const table = TABLES[tableName];
  const values = { ...columns, url, name: title };
  const [saved] = before
    ? await tx.update(table).set(values).where(eq(table.id, before.id)).returning({ id: table.id })
    : await tx.insert(table).values(values).returning({ id: table.id });
  if (!saved) throw new Error(`${title} was not stored`);
  const differences = await saveDetails(tx, saved.id, details);
  if (!before) return;
  for (const [key, value] of Object.entries(values)) reportChange(key, before[key], value);
  for (const [name, difference] of Object.entries(differences)) reportChange(name, ...difference);
}

async function store(db: Database, url: string, page: ParsedPage, report: CrawlReport): Promise<"added" | "changed" | null> {
  return db.transaction(async (tx) => {
    const now = new Date();
    const [stored] = await tx.select().from(regelwiki).where(eq(regelwiki.url, url));
    const [latest] = await tx
      .select({ seenFrom: regelwikiVersion.seenFrom, textHash: regelwikiVersion.textHash, html: regelwikiVersion.html })
      .from(regelwikiVersion)
      .where(eq(regelwikiVersion.url, url))
      .orderBy(desc(regelwikiVersion.seenFrom))
      .limit(1);
    const values = { title: page.title, body: page.body, parents: page.parents, lastSeen: now, removedAt: null };
    await tx
      .insert(regelwiki)
      .values({ url, ...values })
      .onConflictDoUpdate({ target: regelwiki.url, set: values });

    const changed = !latest || textHash(stored?.title ?? "", latest.html) !== page.textHash;
    if (changed) {
      const version = { url, seenFrom: now, changedAfter: stored?.lastSeen ?? null, textHash: page.textHash, html: page.html };
      await tx.insert(regelwikiVersion).values(version);
    } else if (latest.textHash !== page.textHash || latest.html !== page.html) {
      await tx
        .update(regelwikiVersion)
        .set({ textHash: page.textHash, html: page.html })
        .where(and(eq(regelwikiVersion.url, url), eq(regelwikiVersion.seenFrom, latest.seenFrom)));
    }
    const moved = stored !== undefined && stored.parents.join() !== page.parents.join();
    await saveGameData(tx, { ...page, url, lastSeen: now }, report, { reportUnparsed: changed || moved });
    if (!stored || stored.removedAt) return "added";
    return changed ? "changed" : null;
  });
}

const emptyReport = (): CrawlReport => ({
  date: new Date(),
  pages: 0,
  added: [],
  changed: [],
  removed: null,
  failed: [],
  fieldChanges: [],
  unparsed: [],
});

export async function reparse(db: Database): Promise<CrawlReport> {
  const report = emptyReport();
  const pages = await db
    .select({ url: regelwiki.url, title: regelwiki.title, parents: regelwiki.parents, lastSeen: regelwiki.lastSeen })
    .from(regelwiki)
    .orderBy(regelwiki.url);
  for (const page of pages) {
    try {
      const [latest] = await db
        .select({ html: regelwikiVersion.html })
        .from(regelwikiVersion)
        .where(eq(regelwikiVersion.url, page.url))
        .orderBy(desc(regelwikiVersion.seenFrom))
        .limit(1);
      if (!latest) continue;
      await db.transaction((tx) => saveGameData(tx, { ...page, ...latest }, report, { reportUnparsed: true }));
      report.pages++;
    } catch (error) {
      report.failed.push({ url: page.url, error: errorMessage(error) });
    }
  }
  return report;
}

export async function crawl(db: Database, fetch: Fetch = fetchPage, base = DEFAULT_BASE): Promise<CrawlReport> {
  const report = emptyReport();
  const { origin } = new URL(base);
  const queue = new Map<string, string>();
  const enqueue = (url: string) => {
    if (!queue.has(pageKey(url))) queue.set(pageKey(url), url);
  };
  for (const url of sitemapUrls((await fetch(new URL("sitemap.xml", base).href)) ?? "")) {
    const { origin: other, pathname } = new URL(url);
    if (other === origin && !EXCLUDED.includes(pathname)) enqueue(url);
  }
  if (queue.size === 0) throw new Error("the sitemap lists no pages");

  let visited = 0;
  for (const url of queue.values()) {
    try {
      const html = await fetch(url);
      if (html === null) continue;
      const page = parsePage(html, url);
      if ([...page.parents, page.title][0] === WDV) continue;
      for (const link of page.links) enqueue(link);
      const change = await store(db, url, page, report);
      report.pages++;
      if (change) report[change].push({ title: page.title, url });
    } catch (error) {
      report.failed.push({ url, error: errorMessage(error) });
    } finally {
      if (++visited % PROGRESS_EVERY === 0) {
        const { added, changed, failed } = report;
        console.log(
          `${visited} of ${queue.size} pages: ${added.length} new, ${changed.length} changed, ${failed.length} failed`,
        );
      }
    }
  }

  const failedUrls = report.failed.map(({ url }) => url);
  const [storedFailure] = await db
    .select({ url: regelwiki.url })
    .from(regelwiki)
    .where(
      and(inArray(regelwiki.url, failedUrls), gt(regelwiki.lastSeen, new Date(report.date.getTime() - HOLD_REMOVALS_FOR))),
    )
    .limit(1);
  if (!storedFailure) {
    report.removed = await db
      .update(regelwiki)
      .set({ removedAt: new Date() })
      .where(and(isNull(regelwiki.removedAt), lt(regelwiki.lastSeen, report.date)))
      .returning({ title: regelwiki.title, url: regelwiki.url });
  }
  return report;
}
