import { mkdtemp } from "node:fs/promises";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { schema } from "@dsabot/db";
import { startDatabase, type TestDatabase } from "@dsabot/db/testing";
import { asc, eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { crawl } from "../src/crawl.ts";
import { DEFAULT_BASE as BASE } from "../src/parse.ts";
import { formatWaybackReport } from "../src/report.ts";
import { type Archive, type Capture, get, importHistory, listCaptures, rememberRedirects } from "../src/wayback.ts";
import { INDEX, index, page, RULE, rule, SPELL, sitemap, spell } from "./pages.ts";

const { regelwikiVersion } = schema;
const OLD_SPELL = "http://www.ulisses-regelwiki.de:80/index.php/ZS_KleinerFunkenflug.html";
const PORTAL_SPELL = "https://ulisses-regelwiki.de/zauber.html?zauber=Kleiner%20Funkenflug";
const OLD_RULE = "https://ulisses-regelwiki.de/index.php/SF_Hammerschlag.html";
const GONE = "https://ulisses-regelwiki.de/index.php/Verschwunden.html";

const old = (text: string, markup = "") => page(["Zaubersprüche", "Kleiner Funkenflug"], `<p${markup}>Kosten: ${text}</p>`);
const capture = (url: string, timestamp: string, digest: string, html: string | null): [Capture, string | null] => [
  { url, timestamp: `${timestamp}000000`, digest },
  html,
];
const CAPTURES = [
  capture(OLD_SPELL, "20170301", "A1", old("8 AsP")),
  capture(OLD_SPELL, "20180301", "A2", old("8 AsP", ' class="a"')),
  capture(OLD_SPELL, "20190301", "A3", old("8 AsP", ' class="b"')),
  capture(OLD_SPELL, "20200101", "A4", old("8 AsP", ' class="c"')),
  capture(OLD_SPELL, "20200601", "A4", old("8 AsP", ' class="c"')),
  capture(OLD_SPELL, "20210101", "C", old("6 AsP")),
  capture(PORTAL_SPELL, "20220101", "D", spell().replace('class="header"', 'class="header" id="alt"')),
  capture(SPELL, "20240101", "E", spell()),
  capture(OLD_RULE, "20190101", "R1", rule("leicht erschwert")),
  capture(OLD_RULE, "20200101", "R2", null),
  capture(GONE, "20190101", "G", "<html></html>"),
];

let database: TestDatabase;
let fetched: string[];

const archive: Archive = {
  async capture({ url, timestamp }) {
    fetched.push(`${timestamp.slice(0, 8)} ${url}`);
    const html = CAPTURES.find(([c]) => c.url === url && c.timestamp === timestamp)?.[1];
    if (!html) throw new Error("GET: 404");
    return html;
  },
  async resolve(url) {
    return url === OLD_RULE ? RULE : null;
  },
};
const run = () =>
  importHistory(
    database.db,
    CAPTURES.map(([c]) => c),
    archive,
  );
const versions = (url: string) =>
  database.db.select().from(regelwikiVersion).where(eq(regelwikiVersion.url, url)).orderBy(asc(regelwikiVersion.seenFrom));
const day = (date: string) => new Date(`${date}T00:00:00Z`);

beforeAll(async () => {
  database = await startDatabase();
});
afterAll(async () => {
  await database?.stop();
});
beforeEach(async () => {
  await database.reset();
  fetched = [];
  const site = new Map([
    [`${BASE}sitemap.xml`, sitemap(RULE, INDEX)],
    [RULE, rule()],
    [INDEX, index],
    [SPELL, spell()],
  ]);
  await crawl(database.db, async (url) => site.get(url) ?? null);
});

test("imports the changes of a page from all eras of the archive, fetching as few captures as needed", async () => {
  const [crawled] = await versions(SPELL);
  const report = await run();

  expect(fetched).toEqual([
    `20190101 ${OLD_RULE}`,
    `20200101 ${OLD_RULE}`,
    `20170301 ${OLD_SPELL}`,
    `20240101 ${SPELL}`,
    `20200101 ${OLD_SPELL}`,
    `20210101 ${OLD_SPELL}`,
    `20220101 ${PORTAL_SPELL}`,
  ]);
  expect(await versions(SPELL)).toMatchObject([
    { seenFrom: day("2017-03-01"), changedAfter: null, source: "wayback", originalUrl: OLD_SPELL },
    { seenFrom: day("2021-01-01"), changedAfter: day("2020-06-01"), source: "wayback", originalUrl: OLD_SPELL },
    {
      seenFrom: day("2022-01-01"),
      changedAfter: day("2021-01-01"),
      source: "wayback",
      originalUrl: PORTAL_SPELL,
      html: crawled?.html,
    },
  ]);
  expect(await versions(RULE)).toMatchObject([
    { seenFrom: day("2019-01-01"), changedAfter: null, source: "wayback", originalUrl: OLD_RULE },
    { changedAfter: day("2019-01-01"), source: "crawl", originalUrl: null },
  ]);

  expect(report).toMatchObject({
    pages: 2,
    imported: 2,
    versions: 4,
    requests: 7,
    unmapped: [{ url: GONE, captures: 1 }],
    failed: [{ url: `https://web.archive.org/web/20200101000000id_/${OLD_RULE}`, error: "GET: 404" }],
    eraChanges: [
      { title: "Hammerschlag", url: RULE, changedAfter: day("2019-01-01") },
      { title: "Funkenflug", url: SPELL, changedAfter: day("2021-01-01"), seenFrom: day("2022-01-01") },
    ],
  });
  expect(report.coverage).toEqual([
    { title: "Hammerschlag", url: RULE, captures: 2, first: day("2019-01-01"), gap: [day("2019-01-01"), day("2020-01-01")] },
    { title: "Funkenflug", url: SPELL, captures: 8, first: day("2017-03-01"), gap: [day("2022-01-01"), day("2024-01-01")] },
    { title: "Zauberauswahl", url: INDEX, captures: 0, first: null, gap: null },
  ]);
  expect(formatWaybackReport(report)).toContain(`**Ohne Archivkopie (1)**\n- Zauberauswahl: <${INDEX}>`);
});

test("skips the pages it has imported when it runs again", async () => {
  await run();
  const before = await database.db.select().from(regelwikiVersion);
  fetched = [];
  expect(await run()).toMatchObject({ pages: 0, versions: 0, requests: 0 });
  expect(fetched).toEqual([]);
  expect(await database.db.select().from(regelwikiVersion)).toEqual(before);
});

test("imports only the pages with a given title, without asking the live site", async () => {
  const report = await importHistory(
    database.db,
    CAPTURES.map(([c]) => c),
    { ...archive, resolve: () => Promise.reject(new Error("asked the live site")) },
    "funkenflug",
  );
  expect(report).toMatchObject({ pages: 1, versions: 3, unmapped: [] });
  expect(report.coverage.map((page) => page.url)).toEqual([SPELL]);
  expect(await versions(RULE)).toMatchObject([{ source: "crawl" }]);
});

test("lists the captures of a prefix page by page", async () => {
  const requests: string[] = [];
  const pages = [
    [["original", "timestamp", "digest"], [OLD_SPELL, "20170301000000", "A1"], [], ["key 1"]],
    [
      ["original", "timestamp", "digest"],
      [SPELL, "20240101000000", "E"],
    ],
  ];
  const captures = await listCaptures("ulisses-regelwiki.de/", async (url) => {
    requests.push(url);
    return JSON.stringify(pages[requests.length - 1]);
  });
  expect(captures).toEqual([
    { url: OLD_SPELL, timestamp: "20170301000000", digest: "A1" },
    { url: SPELL, timestamp: "20240101000000", digest: "E" },
  ]);
  expect(new URL(requests[1] ?? "").searchParams.get("resumeKey")).toBe("key 1");
});

test("fetches from the archive without fetch, following redirects to the capture", async () => {
  const server = createServer((request, response) => {
    if (request.url === "/web/2025id_/page") response.writeHead(302, { location: "/web/20250210id_/page" }).end();
    else if (request.url === "/web/20250210id_/page") response.end("<html>Seite</html>");
    else response.writeHead(404).end();
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    expect(await get(`${base}/web/2025id_/page`)).toBe("<html>Seite</html>");
    await expect(get(`${base}/web/missing`)).rejects.toThrow("404");
  } finally {
    server.close();
  }
});

test("remembers where the live site redirected an old address, for the next run", async () => {
  const file = join(await mkdtemp(join(tmpdir(), "redirects-")), "redirects.json");
  const asked: string[] = [];
  const live: Archive = {
    ...archive,
    async resolve(url) {
      asked.push(url);
      return url === OLD_RULE ? RULE : null;
    },
  };
  for (const _ of [1, 2]) {
    const source = await rememberRedirects(file, live);
    expect([await source.resolve(OLD_RULE), await source.resolve(GONE)]).toEqual([RULE, null]);
  }
  expect(asked).toEqual([OLD_RULE, GONE]);
});
