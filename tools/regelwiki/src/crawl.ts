import { setTimeout } from "node:timers/promises";
import { type Database, schema } from "@dsabot/db";
import { and, desc, eq, gt, inArray, isNull, lt, or, type SQL, sql } from "drizzle-orm";
import type { PgColumn, PgInsertValue, PgTable } from "drizzle-orm/pg-core";
import { type Entry, readGameData, type Unparsed } from "./gamedata.ts";
import { DEFAULT_BASE, type ParsedPage, parsePage, readText, sitemapUrls, textHash } from "./parse.ts";

const {
  regelwiki,
  regelwikiVersion,
  publikation,
  zaubererweiterung,
  liturgieerweiterung,
  kreaturangriff,
  kreaturkunde,
  wurfergebnis,
} = schema;

type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

export type Fetch = (url: string) => Promise<string | null>;

export interface Page {
  title: string;
  url: string;
}

interface StoredPage extends Page {
  parents: string[];
  removedAt: Date | null;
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
const TABLES = {
  zauber: schema.zauber,
  liturgie: schema.liturgie,
  talent: schema.talent,
  kampftechnik: schema.kampftechnik,
  gift: schema.gift,
  krankheit: schema.krankheit,
  elixier: schema.elixier,
  pflanze: schema.pflanze,
  waffe: schema.waffe,
  ruestung: schema.ruestung,
  sonderfertigkeit: schema.sonderfertigkeit,
  vorteil: schema.vorteil,
  kreatur: schema.kreatur,
  wurftabelle: schema.wurftabelle,
} satisfies Record<Entry["table"], unknown>;

const REPORTED: { [E in Entry as E["table"]]: (keyof E["values"])[] } = {
  zauber: [
    "url",
    "probe",
    "probeModifikator",
    "aspKosten",
    "aspKostenPro",
    "aspKostenIntervall",
    "aspKostenPermanent",
    "kostenModifizierbar",
    "zielkategorie",
    "merkmal",
    "verbreitung",
    "steigerungsfaktor",
  ],
  liturgie: [
    "url",
    "probe",
    "probeModifikator",
    "kapKosten",
    "kapKostenPro",
    "kapKostenIntervall",
    "kapKostenPermanent",
    "kostenModifizierbar",
    "zielkategorie",
    "verbreitung",
    "steigerungsfaktor",
  ],
  talent: ["url", "probe", "anwendungsgebiete", "belastung", "steigerungsfaktor"],
  kampftechnik: ["url", "kategorie", "leiteigenschaft", "steigerungsfaktor"],
  gift: ["url", "kategorie", "stufe", "rezepttyp", "brauschwierigkeit", "apWert"],
  krankheit: ["url", "kategorie", "stufe", "apWert"],
  elixier: ["url", "rezepttyp", "brauschwierigkeit", "apWert", "qualitaetsstufen"],
  pflanze: ["url", "pflanzentyp", "suchschwierigkeit", "bestimmungsschwierigkeit", "anwendungen"],
  waffe: ["kampftechnik", "tp", "leiteigenschaft", "schadensschwelle", "attackeMod", "paradeMod", "ladezeit"],
  ruestung: ["kategorie", "rs", "be"],
  sonderfertigkeit: ["art", "kategorie", "typ", "kampftechniken", "volumen", "apWert"],
  vorteil: ["art", "tier", "apWert"],
  kreatur: [
    "kategorie",
    "mu",
    "kl",
    "in",
    "ch",
    "ff",
    "ge",
    "ko",
    "kk",
    "lep",
    "asp",
    "kap",
    "ini",
    "vw",
    "sk",
    "zk",
    "gsText",
    "rs",
    "be",
    "aktionen",
  ],
  wurftabelle: ["art"],
};
const LABELS: Record<string, string> = {
  url: "URL",
  probeModifikator: "Probe-Modifikator",
  aspKosten: "AsP-Kosten",
  aspKostenPro: "AsP-Kosten pro Intervall",
  aspKostenIntervall: "Intervall",
  aspKostenPermanent: "davon permanent",
  kapKosten: "KaP-Kosten",
  kapKostenPro: "KaP-Kosten pro Intervall",
  kapKostenIntervall: "Intervall",
  kapKostenPermanent: "davon permanent",
  kostenModifizierbar: "Kosten modifizierbar",
  qualitaetsstufen: "Qualitätsstufen",
  apWert: "AP-Wert",
  attackeMod: "AT-Mod",
  paradeMod: "PA-Mod",
  lep: "LeP",
  asp: "AsP",
  kap: "KaP",
  ini: "INI",
  gsText: "GS",
};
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

function label(column: string): string {
  if (column.length === 2) return column.toUpperCase();
  return LABELS[column] ?? `${column.charAt(0).toUpperCase()}${column.slice(1)}`;
}

function identity({ table: name, values }: Entry): { target: PgColumn[]; where: SQL | undefined } {
  if (name === "zauber" || name === "liturgie") {
    const { art, name: title } = TABLES[name];
    return { target: [art, title], where: and(eq(art, values.art), eq(title, values.name)) };
  }
  const key = TABLES[name].url.isUnique ? "url" : "name";
  const column = TABLES[name][key];
  return { target: [column], where: eq(column, values[key]) };
}

type Difference = [before: string[], after: string[]];

const withoutKeys = (row: object) =>
  Object.entries(row)
    .filter(([key, value]) => value !== null && key !== "nr" && !key.endsWith("Id"))
    .map(([, value]) => value)
    .join(" ");

async function replaceRows<Table extends PgTable>(
  tx: Transaction,
  table: Table,
  isPart: SQL,
  rows: PgInsertValue<Table>[],
): Promise<Difference> {
  const before = (await tx.delete(table).where(isPart).returning()).map(withoutKeys);
  const after = rows.length > 0 ? (await tx.insert(table).values(rows).returning()).map(withoutKeys) : [];
  return [before.filter((row) => !after.includes(row)), after.filter((row) => !before.includes(row))];
}

const numbered = <Row, Parent>(rows: Row[], parent: Parent) => rows.map((row, i) => ({ ...row, ...parent, nr: i + 1 }));

async function saveParts(tx: Transaction, entry: Entry, id: number): Promise<Record<string, Difference>> {
  switch (entry.table) {
    case "zauber": {
      const rows = numbered(entry.erweiterungen, { zauberId: id });
      return { Erweiterungen: await replaceRows(tx, zaubererweiterung, eq(zaubererweiterung.zauberId, id), rows) };
    }
    case "liturgie": {
      const rows = numbered(entry.erweiterungen, { liturgieId: id });
      return { Erweiterungen: await replaceRows(tx, liturgieerweiterung, eq(liturgieerweiterung.liturgieId, id), rows) };
    }
    case "kreatur": {
      const angriffe = numbered(entry.angriffe, { kreaturId: id });
      const kunde = numbered(entry.kunde, { kreaturId: id });
      return {
        Angriffe: await replaceRows(tx, kreaturangriff, eq(kreaturangriff.kreaturId, id), angriffe),
        Kunde: await replaceRows(tx, kreaturkunde, eq(kreaturkunde.kreaturId, id), kunde),
      };
    }
    case "wurftabelle": {
      const rows = numbered(entry.ergebnisse, { wurftabelleId: id });
      return { Ergebnisse: await replaceRows(tx, wurfergebnis, eq(wurfergebnis.wurftabelleId, id), rows) };
    }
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

async function saveGameData(tx: Transaction, page: StoredPage, html: string, report: CrawlReport, reportUnparsed: boolean) {
  if (readText(html) === "") return;
  const { title, url, parents, removedAt } = page;
  const { entry, publikationen, unparsed } = readGameData(url, title, parents, html);
  await tx.delete(publikation).where(eq(publikation.url, url));
  if (publikationen.length > 0) {
    await tx
      .insert(publikation)
      .values(publikationen.map((p) => ({ ...p, url })))
      .onConflictDoNothing();
  }
  if (reportUnparsed) report.unparsed.push(...unparsed.map((u) => ({ title, url, ...u })));
  const reportChange = (field: string, before: unknown, after: unknown) => {
    if (format(before) !== format(after))
      report.fieldChanges.push({ title, url, field, before: format(before), after: format(after) });
  };

  if (!entry) {
    for (const { table } of await deleteOtherEntries(tx, url)) reportChange("Tabelle", table, null);
    return;
  }
  const table = TABLES[entry.table];
  const { target, where } = identity(entry);
  const known: (Record<string, unknown> & { id: number; name: string })[] = await tx
    .select()
    .from(table)
    .where(or(where, eq(table.url, url)));
  const before = known.find(({ name }) => name === entry.values.name) ?? known[0];
  if (removedAt && before && before.url !== url) return;
  if (before && before.name !== entry.values.name) {
    await tx.update(table).set({ name: entry.values.name }).where(eq(table.id, before.id));
    reportChange("Name", before.name, entry.values.name);
  }
  const [row] = await tx
    .insert(table)
    .values(entry.values)
    .onConflictDoUpdate({ target, set: entry.values })
    .returning({ id: table.id });
  if (!row) throw new Error(`${entry.values.name} was not stored`);
  const parts = await saveParts(tx, entry, row.id);
  for (const { table: other, name } of await deleteOtherEntries(tx, url, { table: entry.table, id: row.id })) {
    if (other === entry.table) reportChange("Name", name, entry.values.name);
    else reportChange("Tabelle", other, entry.table);
  }
  if (!before) return;
  const reported: string[] = REPORTED[entry.table];
  for (const [key, value] of Object.entries(entry.values)) {
    if (reported.includes(key) || format(value) === "–") reportChange(label(key), before[key], value);
  }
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
    if (outdated) {
      await tx
        .update(regelwikiVersion)
        .set({ textHash: page.textHash })
        .where(and(eq(regelwikiVersion.url, url), eq(regelwikiVersion.seenFrom, latest.seenFrom)));
    }
    const changed = latest?.textHash !== page.textHash && !outdated;
    if (changed) {
      const version = { url, seenFrom: now, changedAfter: stored?.lastSeen ?? null, textHash: page.textHash, html: page.html };
      await tx.insert(regelwikiVersion).values(version);
    }
    const moved = stored !== undefined && stored.parents.join() !== page.parents.join();
    await saveGameData(
      tx,
      { title: page.title, url, parents: page.parents, removedAt: null },
      page.html,
      report,
      changed || moved,
    );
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
      removedAt: regelwiki.removedAt,
    })
    .from(regelwikiVersion)
    .innerJoin(regelwiki, eq(regelwiki.url, regelwikiVersion.url))
    .orderBy(regelwikiVersion.url, desc(regelwikiVersion.seenFrom));
  pages.sort(
    (a, b) => Number(a.removedAt !== null) - Number(b.removedAt !== null) || a.lastSeen.getTime() - b.lastSeen.getTime(),
  );
  for (const page of pages) {
    try {
      await db.transaction((tx) => saveGameData(tx, page, page.html, report, true));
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
