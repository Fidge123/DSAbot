import { setTimeout } from "node:timers/promises";
import { type Database, schema } from "@dsabot/db";
import { and, desc, eq, gt, inArray, isNull, lt, ne, sql } from "drizzle-orm";
import { type Entry, readGameData, type Unparsed } from "./gamedata.ts";
import { DEFAULT_BASE, type ParsedPage, parsePage, sitemapUrls, textHash } from "./parse.ts";

const {
  regelwiki,
  regelwikiVersion,
  publikation,
  zauber,
  zaubererweiterung,
  liturgie,
  liturgieerweiterung,
  talent,
  kampftechnik,
  gift,
  krankheit,
  elixier,
  pflanze,
  waffe,
  ruestung,
  sonderfertigkeit,
  vorteil,
  kreatur,
  kreaturangriff,
  kreaturkunde,
  wurftabelle,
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
  zauber,
  liturgie,
  talent,
  kampftechnik,
  gift,
  krankheit,
  elixier,
  pflanze,
  waffe,
  ruestung,
  sonderfertigkeit,
  vorteil,
  kreatur,
  wurftabelle,
};

const REPORTED: Record<Entry["table"], Record<string, string>> = {
  zauber: {
    url: "URL",
    probe: "Probe",
    probeModifikator: "Probe-Modifikator",
    aspKosten: "AsP-Kosten",
    aspKostenPro: "AsP-Kosten pro Intervall",
    aspKostenIntervall: "Intervall",
    aspKostenPermanent: "davon permanent",
    kostenModifizierbar: "Kosten modifizierbar",
    zielkategorie: "Zielkategorie",
    merkmal: "Merkmal",
    verbreitung: "Verbreitung",
    steigerungsfaktor: "Steigerungsfaktor",
  },
  liturgie: {
    url: "URL",
    probe: "Probe",
    probeModifikator: "Probe-Modifikator",
    kapKosten: "KaP-Kosten",
    kapKostenPro: "KaP-Kosten pro Intervall",
    kapKostenIntervall: "Intervall",
    kapKostenPermanent: "davon permanent",
    kostenModifizierbar: "Kosten modifizierbar",
    zielkategorie: "Zielkategorie",
    verbreitung: "Verbreitung",
    steigerungsfaktor: "Steigerungsfaktor",
  },
  talent: {
    url: "URL",
    probe: "Probe",
    anwendungsgebiete: "Anwendungsgebiete",
    belastung: "Belastung",
    steigerungsfaktor: "Steigerungsfaktor",
  },
  kampftechnik: {
    url: "URL",
    kategorie: "Kategorie",
    leiteigenschaft: "Leiteigenschaft",
    steigerungsfaktor: "Steigerungsfaktor",
  },
  gift: {
    url: "URL",
    kategorie: "Kategorie",
    stufe: "Stufe",
    rezepttyp: "Rezepttyp",
    brauschwierigkeit: "Brauschwierigkeit",
    apWert: "AP-Wert",
  },
  krankheit: {
    url: "URL",
    kategorie: "Kategorie",
    stufe: "Stufe",
    apWert: "AP-Wert",
  },
  elixier: {
    url: "URL",
    rezepttyp: "Rezepttyp",
    brauschwierigkeit: "Brauschwierigkeit",
    apWert: "AP-Wert",
    qualitaetsstufen: "Qualitätsstufen",
  },
  pflanze: {
    url: "URL",
    pflanzentyp: "Pflanzentyp",
    suchschwierigkeit: "Suchschwierigkeit",
    bestimmungsschwierigkeit: "Bestimmungsschwierigkeit",
    anwendungen: "Anwendungen",
  },
  waffe: {
    name: "Name",
    kampftechnik: "Kampftechnik",
    leiteigenschaft: "Leiteigenschaft",
    schadensschwelle: "Schadensschwelle",
    attackeMod: "AT-Mod",
    paradeMod: "PA-Mod",
    ladezeit: "Ladezeit",
  },
  ruestung: {
    name: "Name",
    kategorie: "Kategorie",
    rs: "RS",
    be: "BE",
  },
  sonderfertigkeit: {
    name: "Name",
    art: "Art",
    kategorie: "Kategorie",
    kampftechniken: "Kampftechniken",
    volumen: "Volumen",
    apWert: "AP-Wert",
  },
  vorteil: {
    name: "Name",
    art: "Art",
    tier: "Tier",
    apWert: "AP-Wert",
  },
  kreatur: {
    name: "Name",
    kategorie: "Kategorie",
    mu: "MU",
    kl: "KL",
    in: "IN",
    ch: "CH",
    ff: "FF",
    ge: "GE",
    ko: "KO",
    kk: "KK",
    lep: "LeP",
    asp: "AsP",
    kap: "KaP",
    ini: "INI",
    vw: "VW",
    sk: "SK",
    zk: "ZK",
    gsText: "GS",
    rs: "RS",
    be: "BE",
    aktionen: "Aktionen",
  },
  wurftabelle: { name: "Name", art: "Art" },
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

function format(value: unknown): string {
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "boolean") return value ? "ja" : "nein";
  return value === null || value === undefined ? "–" : String(value);
}

interface Saved {
  before: Record<string, unknown> | undefined;
  others: { name: string }[];
}

async function saveEntry(tx: Transaction, entry: Entry): Promise<Saved> {
  const { values } = entry;
  if (entry.table === "zauber" || entry.table === "liturgie") {
    const [table, extensions, parent] =
      entry.table === "zauber"
        ? ([zauber, zaubererweiterung, zaubererweiterung.zauberId] as const)
        : ([liturgie, liturgieerweiterung, liturgieerweiterung.liturgieId] as const);
    const [before] = await tx
      .select()
      .from(table)
      .where(and(eq(table.art, entry.values.art), eq(table.name, values.name)));
    const others = await tx
      .select({ name: table.name })
      .from(table)
      .where(and(eq(table.url, values.url), ne(table.name, values.name)));
    const [row] = await tx
      .insert(table)
      .values(entry.values)
      .onConflictDoUpdate({ target: [table.art, table.name], set: entry.values })
      .returning({ id: table.id });
    if (!row) throw new Error(`${values.name} was not stored`);
    await tx.delete(extensions).where(eq(parent, row.id));
    if (entry.erweiterungen.length > 0) {
      await (entry.table === "zauber"
        ? tx.insert(zaubererweiterung).values(entry.erweiterungen.map((e, i) => ({ ...e, nr: i + 1, zauberId: row.id })))
        : tx.insert(liturgieerweiterung).values(entry.erweiterungen.map((e, i) => ({ ...e, nr: i + 1, liturgieId: row.id }))));
    }
    return { before, others };
  }
  if (entry.table === "kreatur") {
    const [before] = await tx.select().from(kreatur).where(eq(kreatur.url, values.url));
    const [row] = await tx
      .insert(kreatur)
      .values(entry.values)
      .onConflictDoUpdate({ target: kreatur.url, set: entry.values })
      .returning({ id: kreatur.id });
    if (!row) throw new Error(`${values.name} was not stored`);
    await tx.delete(kreaturangriff).where(eq(kreaturangriff.kreaturId, row.id));
    await tx.delete(kreaturkunde).where(eq(kreaturkunde.kreaturId, row.id));
    if (entry.angriffe.length > 0) {
      await tx.insert(kreaturangriff).values(entry.angriffe.map((a, i) => ({ ...a, nr: i + 1, kreaturId: row.id })));
    }
    if (entry.kunde.length > 0) {
      await tx.insert(kreaturkunde).values(entry.kunde.map((k, i) => ({ ...k, nr: i + 1, kreaturId: row.id })));
    }
    return { before, others: [] };
  }
  if (
    entry.table === "waffe" ||
    entry.table === "ruestung" ||
    entry.table === "sonderfertigkeit" ||
    entry.table === "vorteil"
  ) {
    const table = { waffe, ruestung, sonderfertigkeit, vorteil }[entry.table];
    const [before] = await tx.select().from(table).where(eq(table.url, values.url));
    await tx.insert(table).values(values).onConflictDoUpdate({ target: table.url, set: values });
    return { before, others: [] };
  }
  if (entry.table === "wurftabelle") {
    const [before] = await tx.select().from(wurftabelle).where(eq(wurftabelle.url, values.url));
    const [row] = await tx
      .insert(wurftabelle)
      .values(entry.values)
      .onConflictDoUpdate({ target: wurftabelle.url, set: entry.values })
      .returning({ id: wurftabelle.id });
    if (!row) throw new Error(`${values.name} was not stored`);
    await tx.delete(wurfergebnis).where(eq(wurfergebnis.wurftabelleId, row.id));
    if (entry.ergebnisse.length > 0) {
      await tx.insert(wurfergebnis).values(entry.ergebnisse.map((e, i) => ({ ...e, nr: i + 1, wurftabelleId: row.id })));
    }
    return { before, others: [] };
  }
  const table = { talent, kampftechnik, gift, krankheit, elixier, pflanze }[entry.table];
  const [before] = await tx.select().from(table).where(eq(table.name, values.name));
  const others = await tx
    .select({ name: table.name })
    .from(table)
    .where(and(eq(table.url, values.url), ne(table.name, values.name)));
  await tx.insert(table).values(values).onConflictDoUpdate({ target: table.name, set: values });
  return { before, others };
}

async function saveGameData(
  tx: Transaction,
  { parents, ...page }: StoredPage,
  html: string,
  report: CrawlReport,
  reportUnparsed: boolean,
) {
  const { entry, publikationen, unparsed } = readGameData(page.url, page.title, parents, html);
  await tx.delete(publikation).where(eq(publikation.url, page.url));
  if (publikationen.length > 0) {
    await tx
      .insert(publikation)
      .values(publikationen.map((p) => ({ ...p, url: page.url })))
      .onConflictDoNothing();
  }
  if (reportUnparsed) report.unparsed.push(...unparsed.map((u) => ({ ...page, ...u })));
  const { before, others } = entry ? await saveEntry(tx, entry) : { before: undefined, others: [] };
  if (reportUnparsed && !before) {
    const outdated = await tx.execute<{ name: string }>(
      sql.join(
        Object.entries(TABLES)
          .filter(([name]) => name !== entry?.table)
          .map(([name, table]) => sql`SELECT ${name}::text AS name FROM ${table} WHERE ${table.url} = ${page.url}`),
        sql` UNION `,
      ),
    );
    for (const { name } of outdated.rows)
      report.fieldChanges.push({ ...page, field: "Tabelle", before: name, after: format(entry?.table) });
  }
  if (!entry) return;
  if (!before) {
    for (const { name } of others)
      report.fieldChanges.push({ ...page, field: "Name", before: name, after: entry.values.name });
    return;
  }
  const after: Record<string, unknown> = entry.values;
  for (const [key, field] of Object.entries(REPORTED[entry.table])) {
    if (format(before[key]) !== format(after[key])) {
      report.fieldChanges.push({ ...page, field, before: format(before[key]), after: format(after[key]) });
    }
  }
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
    await saveGameData(tx, { title: page.title, url, parents: page.parents }, page.html, report, changed || moved);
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
  pages.sort((a, b) => a.lastSeen.getTime() - b.lastSeen.getTime());
  for (const { html, lastSeen: _, ...page } of pages) {
    await db.transaction((tx) => saveGameData(tx, page, html, report, true));
    report.pages++;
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
      report.failed.push({ url, error: error instanceof Error ? error.message : String(error) });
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
