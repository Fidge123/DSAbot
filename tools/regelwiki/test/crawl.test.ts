import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { schema } from "@dsabot/db";
import { startDatabase, type TestDatabase } from "@dsabot/db/testing";
import { asc, eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { crawl, fetchPage, reparse } from "../src/crawl.ts";
import { DEFAULT_BASE as BASE } from "../src/parse.ts";
import { formatReport } from "../src/report.ts";
import {
  BOTCH,
  botch,
  CREATURE,
  creature,
  INDEX,
  index,
  POISON,
  page,
  poison,
  RULE,
  rule,
  SPELL,
  sitemap,
  spell,
} from "./pages.ts";

const {
  regelwiki,
  regelwikiVersion,
  publikation,
  zauber,
  zaubererweiterung,
  gift,
  kreatur,
  kreaturangriff,
  kreaturkunde,
  wurftabelle,
  wurfergebnis,
} = schema;
const WDV = `${BASE}wdv.html`;
const SITEMAP = `${BASE}sitemap.xml`;
const BROKEN = `${BASE}kaputt.html`;

let database: TestDatabase;
let site: Map<string, string | null>;
let fetched: string[];

const run = () =>
  crawl(database.db, async (url) => {
    fetched.push(url);
    const html = site.get(url);
    if (html === undefined) throw new Error(`GET ${url}: 404`);
    return html;
  });
const pages = () => database.db.select().from(regelwiki).orderBy(asc(regelwiki.title));
const versions = (url: string) =>
  database.db.select().from(regelwikiVersion).where(eq(regelwikiVersion.url, url)).orderBy(asc(regelwikiVersion.seenFrom));

beforeAll(async () => {
  database = await startDatabase();
});
afterAll(async () => {
  await database?.stop();
});
beforeEach(async () => {
  await database.reset();
  fetched = [];
  site = new Map<string, string | null>([
    [SITEMAP, sitemap(BASE, RULE, INDEX, `${BASE}test_auswahl.html`, "https://ulisses-regelwiki.de/x.html", WDV)],
    [RULE, rule()],
    [INDEX, index],
    [SPELL, spell()],
    [WDV, page(["Wege der Vereinigungen - ab 18 Jahre", "Seite"], "<p>Text</p>")],
  ]);
});

test("stores the pages of the sitemap and the dynamic pages they link to", async () => {
  const report = await run();
  expect((await pages()).map((p) => p.title)).toEqual(["Funkenflug", "Hammerschlag", "Zauberauswahl"]);
  expect(fetched).toEqual([SITEMAP, RULE, INDEX, WDV, SPELL]);
  expect(report).toMatchObject({ pages: 3, changed: [], removed: [], failed: [] });
  expect(report.added.map((p) => p.title)).toEqual(["Hammerschlag", "Zauberauswahl", "Funkenflug"]);
  expect(await versions(SPELL)).toMatchObject([{ changedAfter: null }]);
  expect(await database.db.select().from(zauber)).toMatchObject([{ name: "Funkenflug", url: SPELL, aspKosten: 8 }]);
  expect(await database.db.select().from(zaubererweiterung)).toMatchObject([{ name: "Heller Funke", fw: 8 }]);
  expect(await database.db.select({ url: publikation.url }).from(publikation)).toHaveLength(4);
});

test("visits a dynamic page once when its links differ in case, accents or trailing spaces", async () => {
  const variant = `${BASE}zauber.html?zauber=kleiner+Funkenfl%C3%BCg+`;
  site.set(RULE, rule().replace("</p>", `<a href="${variant}">Funkenflug</a></p>`));
  site.set(variant, spell());
  await run();
  expect(fetched).toEqual([SITEMAP, RULE, INDEX, WDV, variant]);
  expect(await database.db.select({ url: zauber.url }).from(zauber)).toEqual([{ url: variant }]);
});

test("reports changed values, and values it cannot read on new or changed pages", async () => {
  await run();
  const [before] = await database.db.select().from(zauber);
  site.set(SPELL, spell("6 AsP"));
  expect((await run()).fieldChanges).toEqual([
    { title: "Funkenflug", url: SPELL, field: "aspKostenText", before: "8 AsP", after: "6 AsP" },
    { title: "Funkenflug", url: SPELL, field: "aspKosten", before: "8", after: "6" },
  ]);
  expect(await database.db.select().from(zauber)).toMatchObject([{ id: before?.id, aspKosten: 6 }]);

  site.set(SPELL, spell("6 AsP je Funke"));
  const unparsed = [{ title: "Funkenflug", url: SPELL, field: "AsP-Kosten", value: "6 AsP je Funke" }];
  expect(await run()).toMatchObject({ unparsed });
  expect(await run()).toMatchObject({ unparsed: [] });
  expect(await reparse(database.db)).toMatchObject({ fieldChanges: [], unparsed });
});

test("replaces the entry of a renamed page", async () => {
  await run();
  site.set(SPELL, spell("6 AsP").replace('class="header">Funkenflug', 'class="header">Funkenfeuer'));
  expect((await run()).fieldChanges).toEqual([
    { title: "Funkenfeuer", url: SPELL, field: "aspKostenText", before: "8 AsP", after: "6 AsP" },
    { title: "Funkenfeuer", url: SPELL, field: "aspKosten", before: "8", after: "6" },
    { title: "Funkenfeuer", url: SPELL, field: "name", before: "Funkenflug", after: "Funkenfeuer" },
  ]);
  expect(await database.db.select().from(zauber)).toMatchObject([{ id: 1, name: "Funkenfeuer", aspKosten: 6 }]);
});

test("gives a renamed page the entry that already has its new name", async () => {
  const other = `${BASE}funkengift.html`;
  site.set(SITEMAP, sitemap(BASE, POISON, other)).set(POISON, poison("2"));
  site.set(other, poison("5").replaceAll("Funkenkäfergift", "Funkengift"));
  await run();
  site.set(SITEMAP, sitemap(BASE, POISON)).set(POISON, poison("3").replaceAll("Funkenkäfergift", "Funkengift"));
  site.delete(other);
  expect(await run()).toMatchObject({ failed: [], removed: [{ url: other }] });
  expect(await database.db.select().from(gift)).toMatchObject([{ name: "Funkengift", url: POISON, stufe: 3 }]);
});

test("shows where a long value changed, without bold marks", async () => {
  const wolf = (end: string) => creature().replace("bei Regen", `${"bei <strong>Regen</strong>, ".repeat(9)}${end}`);
  site.set(SITEMAP, sitemap(BASE, CREATURE)).set(CREATURE, wolf("im Schnee"));
  await run();
  site.set(CREATURE, wolf("im Sturm"));
  expect(formatReport(await run())).toMatch(/^- Funkenwolf: flucht …[^*]*im Schnee → …[^*]*im Sturm$/m);
  site.set(CREATURE, wolf("im Sturm").replaceAll("<strong>Regen</strong>", "Regen"));
  expect(formatReport(await run())).not.toContain("Geänderte Werte");
});

test("reports lost values, and attacks that changed or are gone", async () => {
  site.set(SITEMAP, sitemap(BASE, CREATURE)).set(CREATURE, creature());
  await run();
  site.set(
    CREATURE,
    creature()
      .replace(/<strong>Flucht:.*/, "")
      .replace(/<p><strong>Waffenlos:.*/, "")
      .replace("AT</strong> 13", "AT</strong> 9"),
  );
  expect((await run()).fieldChanges).toEqual([
    { title: "Funkenwolf", url: CREATURE, field: "flucht", before: "bei Regen", after: "–" },
    {
      title: "Funkenwolf",
      url: CREATURE,
      field: "Angriffe",
      before: expect.stringMatching(/^Biss 13 .*, Waffenlos 10 .*, Funkenhauch 12 /),
      after: expect.stringMatching(/^Biss 9 [^,]*$/),
    },
  ]);
});

test("keeps the values of an entry when its page turns blank or is refilled after a move", async () => {
  const oldPage = `${BASE}z-funkengift.html`;
  site.set(SITEMAP, sitemap(RULE, oldPage)).set(oldPage, poison("2"));
  await run();
  site.set(SITEMAP, sitemap(RULE, POISON)).set(POISON, poison("5"));
  site.delete(oldPage);
  site.delete(RULE);
  expect(await run()).toMatchObject({ removed: null });
  expect(await reparse(database.db)).toMatchObject({ fieldChanges: [] });
  expect(await database.db.select().from(gift)).toMatchObject([{ url: POISON, stufe: 5 }]);
  site.set(POISON, page(["Gifte und Krankheiten", "Gifte", "Tierische Gifte", "Funkenkäfergift"], ""));
  await run();
  expect(await database.db.select().from(gift)).toMatchObject([{ url: POISON, stufe: 5 }]);
  expect(await database.db.select().from(publikation).where(eq(publikation.url, POISON))).toHaveLength(1);
  await database.db
    .update(regelwiki)
    .set({ lastSeen: new Date(0) })
    .where(eq(regelwiki.url, oldPage));
  await reparse(database.db);
  expect(await database.db.select().from(gift)).toMatchObject([{ url: oldPage, stufe: 2 }]);
});

test("gives an entry to the page seen last when a new parser recognises it, and keeps it there", async () => {
  const moved = `${BASE}z-funkengift.html`;
  site.set(SITEMAP, sitemap(BASE, POISON)).set(POISON, poison("2"));
  await run();
  site.set(SITEMAP, sitemap(BASE, moved)).set(moved, poison("5").replace("<li>Gifte</li>", "<li>Neue Gifte</li>"));
  site.delete(POISON);
  await run();
  expect(await database.db.select().from(gift)).toMatchObject([{ url: POISON, stufe: 2 }]);
  const [old] = await database.db.select().from(regelwiki).where(eq(regelwiki.url, POISON));
  await database.db.update(regelwiki).set({ parents: old?.parents }).where(eq(regelwiki.url, moved));
  await reparse(database.db);
  expect(await database.db.select().from(gift)).toMatchObject([{ url: moved, stufe: 5 }]);
  expect(await reparse(database.db)).toMatchObject({ fieldChanges: [] });
});

test("deletes and reports the entry of a page that moved to a category without a table", async () => {
  site.set(SITEMAP, sitemap(BASE, CREATURE)).set(CREATURE, creature());
  await run();
  site.set(CREATURE, creature().replace("<li>Bestiarium</li>", "<li>Legenden</li>"));
  expect((await run()).fieldChanges).toEqual([
    { title: "Funkenwolf", url: CREATURE, field: "Tabelle", before: "kreatur", after: "–" },
  ]);
  expect(await database.db.select().from(kreatur)).toEqual([]);
});

test("moves the entry of a page to its new table, and replaces its publications", async () => {
  site.set(SITEMAP, sitemap(BASE, POISON)).set(POISON, poison());
  await run();
  site.set(POISON, poison().replace("<li>Gifte</li>", "<li>Krankheiten</li>").replace("Seite 12", "Seite 13"));
  expect((await run()).fieldChanges).toEqual([
    { title: "Funkenkäfergift", url: POISON, field: "Tabelle", before: "gift", after: "krankheit" },
  ]);
  expect(await database.db.select().from(gift)).toEqual([]);
  expect(await database.db.select().from(publikation)).toMatchObject([{ seite: "13" }]);
});

test("refills the game data from the stored versions as a crawl does", async () => {
  const otherCreature = `${BASE}funkenwolf.html`;
  site.set(SITEMAP, sitemap(RULE, INDEX, POISON, CREATURE, otherCreature, BOTCH));
  site.set(POISON, poison());
  site.set(CREATURE, creature());
  site.set(otherCreature, creature("40").replace("Biss", "Tritt"));
  site.set(BOTCH, botch());
  await run();
  const tables = async () => ({
    zauber: await database.db.select().from(zauber),
    gift: await database.db.select().from(gift),
    kreatur: (await database.db.select().from(kreatur).orderBy(asc(kreatur.lep))).map((row) => ({ ...row, id: undefined })),
    angriffe: await database.db
      .select({ lep: kreatur.lep, name: kreaturangriff.name, text: kreaturangriff.text })
      .from(kreaturangriff)
      .innerJoin(kreatur, eq(kreatur.id, kreaturangriff.eintragId))
      .orderBy(asc(kreatur.lep), asc(kreaturangriff.nr)),
    kunde: await database.db.select().from(kreaturkunde).orderBy(asc(kreaturkunde.eintragId), asc(kreaturkunde.nr)),
    wurftabelle: await database.db.select().from(wurftabelle),
    wurfergebnisse: await database.db.select().from(wurfergebnis).orderBy(asc(wurfergebnis.nr)),
    erweiterungen: await database.db.select().from(zaubererweiterung),
    publikationen: await database.db.select().from(publikation).orderBy(asc(publikation.buch), asc(publikation.url)),
  });
  const crawled = await tables();
  await database.db.execute(
    sql`TRUNCATE publikation, ${zauber}, ${gift}, ${kreatur}, ${wurftabelle} RESTART IDENTITY CASCADE`,
  );
  fetched = [];
  expect(await reparse(database.db)).toMatchObject({ pages: 7, unparsed: [] });
  expect(fetched).toEqual([]);
  expect(crawled.gift).toMatchObject([{ name: "Funkenkäfergift", stufe: 3 }]);
  expect(crawled.kreatur).toMatchObject([
    { name: "Funkenwolf", lep: 30 },
    { name: "Funkenwolf", lep: 40 },
  ]);
  expect(crawled.angriffe.map(({ name }) => name).join()).toBe("Biss,Waffenlos,Funkenhauch,Tritt,Waffenlos,Funkenhauch");
  expect(crawled.kunde).toHaveLength(6);
  expect(crawled.wurftabelle).toMatchObject([{ name: "Funken-Patzertabelle", art: "patzer" }]);
  expect(crawled.wurfergebnisse).toHaveLength(6);
  expect(await tables()).toEqual(crawled);
});

test("records a new version only when the text changed", async () => {
  await run();
  site.set(RULE, rule().replace("<h1>", '<h1 class="neu">').replace("Seite 250<br>", "Seite 250<br>\n"));
  expect(await run()).toMatchObject({ added: [], changed: [], removed: [] });
  expect(await versions(RULE)).toMatchObject([{ html: expect.stringContaining('class="neu"') }]);

  const before = (await pages()).find((p) => p.url === RULE);
  site.set(RULE, rule("stark erschwert"));
  expect((await run()).changed).toEqual([{ title: "Hammerschlag", url: RULE }]);
  const [first, second] = await versions(RULE);
  expect(first?.changedAfter).toBeNull();
  expect(second?.changedAfter).toEqual(before?.lastSeen);
  expect(second?.html).toContain("stark erschwert");

  site.set(RULE, rule("stark erschwert").replace("<h1>", '<h1 class="neu">'));
  await run();
  expect((await versions(RULE))[0]).toEqual(first);
});

test("records no new version for a text stored with a hash of an older crawler, and updates the hash", async () => {
  await run();
  const [crawled] = await versions(RULE);
  await database.db.update(regelwikiVersion).set({ textHash: "older" }).where(eq(regelwikiVersion.url, RULE));
  expect((await run()).changed).toEqual([]);
  expect(await versions(RULE)).toEqual([crawled]);
});

test("marks a page that is gone as removed, and as added when it is back", async () => {
  await run();
  site.delete(RULE);
  site.set(SITEMAP, sitemap(INDEX, BROKEN));
  site.set(SPELL, null);
  expect(await run()).toMatchObject({
    removed: [
      { title: "Hammerschlag", url: RULE },
      { title: "Funkenflug", url: SPELL },
    ],
    failed: [{ url: BROKEN, error: `GET ${BROKEN}: 404` }],
  });

  site.set(RULE, rule());
  site.set(SPELL, spell());
  site.set(SITEMAP, sitemap(RULE, INDEX));
  expect((await run()).added).toEqual([
    { title: "Hammerschlag", url: RULE },
    { title: "Funkenflug", url: SPELL },
  ]);
  expect((await pages()).every((p) => p.removedAt === null)).toBe(true);
});

test("marks no page as removed while a stored page fails, until it has failed for over a month", async () => {
  await run();
  site.delete(SPELL);
  site.set(SITEMAP, sitemap(INDEX));
  const report = await run();
  expect(report).toMatchObject({ removed: null, failed: [{ url: SPELL, error: `GET ${SPELL}: 404` }] });
  expect((await pages()).every((p) => p.removedAt === null)).toBe(true);

  const longAgo = new Date(Date.now() - 41 * 24 * 60 * 60 * 1000);
  await database.db.update(regelwiki).set({ lastSeen: longAgo }).where(eq(regelwiki.url, SPELL));
  expect((await run()).removed).toEqual([
    { title: "Hammerschlag", url: RULE },
    { title: "Funkenflug", url: SPELL },
  ]);
});

test("fails without marking pages as removed when the sitemap lists no pages", async () => {
  await run();
  site.set(SITEMAP, "<html>Wartung</html>");
  await expect(run()).rejects.toThrow("the sitemap lists no pages");
  expect((await pages()).every((p) => p.removedAt === null)).toBe(true);
});

test("treats a page redirected to the search as missing, and other redirects as failures", async () => {
  const server = createServer((request, response) => {
    if (request.url === "/gone.html") response.writeHead(302, { location: "/suche.html" }).end();
    else if (request.url === "/moved.html") response.writeHead(302, { location: "/wartung.html" }).end();
    else response.end("<html></html>");
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    expect(await fetchPage(`${base}/gone.html`)).toBeNull();
    await expect(fetchPage(`${base}/moved.html`)).rejects.toThrow("redirected to");
    expect(await fetchPage(`${base}/page.html`)).toBe("<html></html>");
  } finally {
    server.close();
  }
});
