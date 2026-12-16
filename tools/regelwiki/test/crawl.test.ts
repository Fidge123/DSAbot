import { schema } from "@dsabot/db";
import { startDatabase, type TestDatabase } from "@dsabot/db/testing";
import { asc, eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { crawl } from "../src/crawl.ts";
import { DEFAULT_BASE as BASE } from "../src/parse.ts";
import { INDEX, index, page, RULE, rule, SPELL, sitemap, spell } from "./pages.ts";

const { regelwiki, regelwikiVersion } = schema;
const WDV = `${BASE}wdv.html`;
const SITEMAP = `${BASE}sitemap.xml`;
const BROKEN = `${BASE}tables.html`;

let database: TestDatabase;
let site: Map<string, string>;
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
  site = new Map([
    [SITEMAP, sitemap(BASE, RULE, INDEX, `${BASE}test_auswahl.html`, "https://ulisses-regelwiki.de/x.html", WDV)],
    [RULE, rule()],
    [INDEX, index],
    [SPELL, spell],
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
});

test("records a new version only when the text changed", async () => {
  await run();
  site.set(RULE, rule().replace("<h1>", '<h1 class="neu">'));
  expect(await run()).toMatchObject({ added: [], changed: [], removed: [] });

  const before = (await pages()).find((p) => p.url === RULE);
  site.set(RULE, rule("stark erschwert"));
  expect((await run()).changed).toEqual([{ title: "Hammerschlag", url: RULE }]);
  const [first, second] = await versions(RULE);
  expect(first?.changedAfter).toBeNull();
  expect(second?.changedAfter).toEqual(before?.lastSeen);
  expect(second?.html).toContain("stark erschwert");
});

test("marks a page that is gone as removed, and as added when it is back", async () => {
  await run();
  site.delete(RULE);
  site.set(SITEMAP, sitemap(INDEX, BROKEN));
  expect(await run()).toMatchObject({
    removed: [{ title: "Hammerschlag", url: RULE }],
    failed: [{ url: BROKEN, error: `GET ${BROKEN}: 404` }],
  });

  site.set(RULE, rule());
  site.set(SITEMAP, sitemap(RULE, INDEX));
  expect((await run()).added).toEqual([{ title: "Hammerschlag", url: RULE }]);
  expect((await pages()).every((p) => p.removedAt === null)).toBe(true);
});

test("marks no page as removed when a stored page failed", async () => {
  await run();
  site.delete(SPELL);
  site.set(SITEMAP, sitemap(INDEX));
  const report = await run();
  expect(report).toMatchObject({ removed: null, failed: [{ url: SPELL, error: `GET ${SPELL}: 404` }] });
  expect((await pages()).every((p) => p.removedAt === null)).toBe(true);
});
