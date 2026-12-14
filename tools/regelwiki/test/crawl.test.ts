import { readFileSync } from "node:fs";
import { schema } from "@dsabot/db";
import { startDatabase, type TestDatabase } from "@dsabot/db/testing";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { crawl, formatReport } from "../src/crawl.ts";

const base = "https://wiki.example/";
const read = (name: string) => readFileSync(new URL(`pages/${name}.html`, import.meta.url), "utf8");
const page = (
  title: string,
  body: string,
  links: string[],
) => `<!DOCTYPE html><html><head><title>${title} - DSA Regel Wiki</title></head>
<body><header><nav>${links.map((l) => `<a href="${l}">${l}</a>`).join("")}</nav></header>
<div id="main"><div class="header">${title}</div><p>${body}</p></div>
<div class="sidebar">${links.map((l) => `<a href="${l}">${l}</a>`).join("")}</div><footer></footer></body></html>`;

let site: Record<string, string>;
let fetched: string[];
const fetchPage = async (url: string) => {
  fetched.push(url);
  const html = site[url];
  if (html === undefined) throw new Error(`GET ${url}: 404`);
  return html;
};

let database: TestDatabase;
beforeAll(async () => {
  database = await startDatabase();
});
afterAll(async () => {
  await database?.stop();
});
beforeEach(async () => {
  await database.reset();
  fetched = [];
  // a links to b and back, and to a page that fails.
  site = {
    [base]: page("Start", "Willkommen", ["a.html"]),
    [`${base}a.html`]: page("A", "Text A", ["b.html", "kaputt.html"]),
    [`${base}b.html`]: page("B", "Text B", ["a.html"]),
    [`${base}kaputt.html`]: read("broken"),
  };
});

const rows = () => database.db.select().from(schema.regelwiki).orderBy(schema.regelwiki.url);

test("keeps every page once, under the first path to it", async () => {
  const report = await crawl(database.db, { base, fetch: fetchPage, log: () => {} });
  expect(await rows()).toMatchObject([
    { url: `${base}a.html`, title: "A", body: "\n\nText A", parents: [], children: [`${base}b.html`, `${base}kaputt.html`] },
    { url: `${base}b.html`, title: "B", body: "\n\nText B", parents: ["A"], children: [`${base}a.html`] },
  ]);
  expect(report).toMatchObject({ pages: 2, bodyNotMatching: [], titleNotMatching: [] });
  expect(report.articleNotFound).toHaveLength(2);
  expect(report.failed).toEqual([`- [ ] A > ${base}kaputt.html: no tbody`]);
  expect(formatReport(report)).toContain("Failed (1):");
});

test("uses the stored copy unless asked to fetch again", async () => {
  await crawl(database.db, { base, fetch: fetchPage, log: () => {} });
  fetched = [];
  await crawl(database.db, { base, fetch: fetchPage, log: () => {} });
  expect(fetched).toEqual([base, `${base}kaputt.html`]);
  expect(await database.db.select().from(schema.regelwikiBackup)).toEqual([]);
});

test("backs up a page whose text changed", async () => {
  await crawl(database.db, { base, fetch: fetchPage, log: () => {} });
  site[`${base}b.html`] = page("B", "Neuer Text", ["a.html"]);
  const report = await crawl(database.db, { base, fetch: fetchPage, log: () => {}, refetch: true });
  expect(report.bodyNotMatching).toEqual([`- [ ] A > B (${base}b.html)`]);
  const [backup] = await database.db.select().from(schema.regelwikiBackup);
  expect(backup).toMatchObject({ url: `${base}b.html`, body: "\n\nText B" });
  const [b] = await database.db
    .select()
    .from(schema.regelwiki)
    .where(eq(schema.regelwiki.url, `${base}b.html`));
  expect(b?.body).toBe("\n\nNeuer Text");

  // A second change keeps the first copy.
  site[`${base}b.html`] = page("B", "Noch neuer", ["a.html"]);
  await crawl(database.db, { base, fetch: fetchPage, log: () => {}, refetch: true });
  expect(await database.db.select().from(schema.regelwikiBackup)).toMatchObject([{ body: "\n\nText B" }]);
});

test("reports a renamed page", async () => {
  await crawl(database.db, { base, fetch: fetchPage, log: () => {} });
  site[`${base}b.html`] = page("Bee", "Text B", ["a.html"]);
  const report = await crawl(database.db, { base, fetch: fetchPage, log: () => {}, refetch: true });
  expect(report.titleNotMatching).toEqual([`- [ ] A > Bee (${base}b.html)`]);
});
