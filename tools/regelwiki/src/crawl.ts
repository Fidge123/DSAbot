import { setTimeout } from "node:timers/promises";
import { type Database, schema } from "@dsabot/db";
import { and, desc, eq, gt, inArray, isNull, lt, or, type SQL, sql } from "drizzle-orm";
import type { PgColumn, PgInsertValue, PgTable } from "drizzle-orm/pg-core";
import { type Entry, TABLES } from "./entries/entry.ts";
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

interface StoredPage extends Page {
  parents: string[];
  html: string;
}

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

type Difference = [before: string[], after: string[]];

const withoutKeys = (row: object) =>
  Object.entries(row)
    .filter(([key, value]) => value !== null && key !== "nr" && key !== "eintragId")
    .map(([, value]) => value)
    .join(" ");

async function replaceRows<Table extends PgTable & { eintragId: PgColumn }>(
  tx: Transaction,
  table: Table,
  id: number,
  rows: Omit<Table["$inferInsert"], "eintragId" | "nr">[],
): Promise<Difference> {
  const before = (await tx.delete(table).where(eq(table.eintragId, id)).returning()).map(withoutKeys);
  const values = rows.map((row, i) => ({ ...row, eintragId: id, nr: i + 1 })) as PgInsertValue<Table>[];
  const after = values.length > 0 ? (await tx.insert(table).values(values).returning()).map(withoutKeys) : [];
  return [before.filter((row) => !after.includes(row)), after.filter((row) => !before.includes(row))];
}

async function saveParts(tx: Transaction, entry: Entry, id: number): Promise<Record<string, Difference>> {
  switch (entry.table) {
    case "zauber":
      return { Erweiterungen: await replaceRows(tx, schema.zaubererweiterung, id, entry.erweiterungen) };
    case "liturgie":
      return { Erweiterungen: await replaceRows(tx, schema.liturgieerweiterung, id, entry.erweiterungen) };
    case "kreatur":
      return {
        Angriffe: await replaceRows(tx, schema.kreaturangriff, id, entry.angriffe),
        Kunde: await replaceRows(tx, schema.kreaturkunde, id, entry.kunde),
      };
    case "ausruestung":
      return { Gegenstände: await replaceRows(tx, schema.gegenstand, id, entry.gegenstaende) };
    case "material":
      return { Verwendungen: await replaceRows(tx, schema.materialverwendung, id, entry.verwendungen) };
    case "wurftabelle":
      return { Ergebnisse: await replaceRows(tx, schema.wurfergebnis, id, entry.ergebnisse) };
    default:
      return {};
  }
}

async function deleteOtherEntries(tx: Transaction, url: string, saved?: { table: string; id: number }) {
  const { rows } = await tx.execute<{ table: Entry["table"]; id: number; name: string }>(
    sql.join(
      Object.entries(TABLES).map(
        ([name, table]) =>
          sql`SELECT ${name}::text AS "table", ${table.id}, ${table.name} FROM ${table} WHERE ${table.url} = ${url}`,
      ),
      sql` UNION ALL `,
    ),
  );
  const others = rows.filter(({ table, id }) => table !== saved?.table || id !== saved.id);
  for (const { table, id } of others) await tx.delete(TABLES[table]).where(eq(TABLES[table].id, id));
  return others;
}

async function saveGameData(
  tx: Transaction,
  { title, url, parents, html }: StoredPage,
  report: CrawlReport,
  { reportUnparsed, alreadyRead }: { reportUnparsed: boolean; alreadyRead?: Set<string> },
) {
  if (readText(html) === "") return;
  alreadyRead?.add(url);
  const { entry, publikationen, unparsed } = readGameData(url, title, parents, html);
  await tx.delete(publikation).where(eq(publikation.url, url));
  const books = publikationen.map((p) => ({ ...p, url }));
  if (books.length > 0) await tx.insert(publikation).values(books).onConflictDoNothing();
  if (reportUnparsed) report.unparsed.push(...unparsed.map((u) => ({ title, url, ...u })));
  const reportChange = (field: string, before: unknown, after: unknown) => {
    if (format(before) !== format(after))
      report.fieldChanges.push({ title, url, field, before: format(before), after: format(after) });
  };
  const deleteOthers = async (saved?: { table: string; id: number }) => {
    for (const { table, name } of await deleteOtherEntries(tx, url, saved)) {
      if (table === saved?.table) reportChange("name", name, title);
      else reportChange("Tabelle", table, saved?.table);
    }
  };

  if (!entry) return deleteOthers();
  const table = TABLES[entry.table];
  const values = { ...entry.values, url, name: title };
  const known: (Record<string, unknown> & { id: number; url: string })[] = await tx
    .select()
    .from(table)
    .where(or(eq(table.url, url), hasName(entry, title)));
  const before = known.find(({ name }) => name === title) ?? known[0];
  if (before && before.url !== url && alreadyRead?.has(before.url)) return deleteOthers();
  const [saved] = before
    ? await tx.update(table).set(values).where(eq(table.id, before.id)).returning({ id: table.id })
    : await tx.insert(table).values(values).returning({ id: table.id });
  if (!saved) throw new Error(`${title} was not stored`);
  const parts = await saveParts(tx, entry, saved.id);
  await deleteOthers({ table: entry.table, id: saved.id });
  if (!before) return;
  for (const [key, value] of Object.entries(values)) reportChange(key, before[key], value);
  for (const [part, difference] of Object.entries(parts)) reportChange(part, ...difference);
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

    const outdated =
      latest && latest.textHash !== page.textHash && textHash(stored?.title ?? "", latest.html) === page.textHash;
    const changed = latest?.textHash !== page.textHash && !outdated;
    if (changed) {
      const version = { url, seenFrom: now, changedAfter: stored?.lastSeen ?? null, textHash: page.textHash, html: page.html };
      await tx.insert(regelwikiVersion).values(version);
    } else if (latest && (outdated || latest.html !== page.html)) {
      await tx
        .update(regelwikiVersion)
        .set({ textHash: page.textHash, html: page.html })
        .where(and(eq(regelwikiVersion.url, url), eq(regelwikiVersion.seenFrom, latest.seenFrom)));
    }
    const moved = stored !== undefined && stored.parents.join() !== page.parents.join();
    await saveGameData(tx, { ...page, url }, report, { reportUnparsed: changed || moved });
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
    .selectDistinctOn([regelwikiVersion.url], {
      url: regelwikiVersion.url,
      title: regelwiki.title,
      parents: regelwiki.parents,
      html: regelwikiVersion.html,
      lastSeen: regelwiki.lastSeen,
    })
    .from(regelwikiVersion)
    .innerJoin(regelwiki, eq(regelwiki.url, regelwikiVersion.url))
    .orderBy(regelwikiVersion.url, desc(regelwikiVersion.seenFrom));
  pages.sort((a, b) => b.lastSeen.getTime() - a.lastSeen.getTime());
  const alreadyRead = new Set<string>();
  for (const page of pages) {
    try {
      await db.transaction((tx) => saveGameData(tx, page, report, { reportUnparsed: true, alreadyRead }));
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
