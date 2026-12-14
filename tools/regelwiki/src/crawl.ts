// The crawl of regelwiki/wiki_links.py: walks the wiki from its navigation and keeps every page in the table
// regelwiki, with a copy of the old row in regelwikibackup when a page changed.
// Unlike Python, a page that fails to parse is reported and skipped instead of ending the crawl,
// and each page is visited once, under the first path that reaches it, so links in a circle end.

import { type Database, schema } from "@dsabot/db";
import { eq } from "drizzle-orm";
import { categories, DEFAULT_BASE, parsePage } from "./parse.ts";

const { regelwiki, regelwikiBackup } = schema;

export type Fetch = (url: string) => Promise<string>;

export interface CrawlOptions {
  base?: string;
  /** Fetch a page again even if the database has it; Python always used the stored copy. */
  refetch?: boolean;
  fetch?: Fetch;
  log?: (line: string) => void;
}

export interface CrawlReport {
  pages: number;
  bodyNotMatching: string[];
  titleNotMatching: string[];
  articleNotFound: string[];
  failed: string[];
}

export const fetchText: Fetch = async (url) => {
  const response = await fetch(url, { headers: { "user-agent": "DSAbot regelwiki crawler" } });
  if (!response.ok) throw new Error(`GET ${url}: ${response.status}`);
  return response.text();
};

const exists = async (db: Database, column: typeof regelwiki.title | typeof regelwiki.body, value: string) =>
  (await db.select({ url: regelwiki.url }).from(regelwiki).where(eq(column, value)).limit(1)).length > 0;

export async function crawl(db: Database, options: CrawlOptions = {}): Promise<CrawlReport> {
  const { base = DEFAULT_BASE, refetch = false, fetch = fetchText, log = console.log } = options;
  const report: CrawlReport = { pages: 0, bodyNotMatching: [], titleNotMatching: [], articleNotFound: [], failed: [] };
  const queue: [string, string[]][] = categories(await fetch(base), base).map((url) => [url, []]);
  const seen = new Set<string>();

  for (let next = queue.shift(); next; next = queue.shift()) {
    const [url, parents] = next;
    if (seen.has(url)) continue;
    seen.add(url);
    try {
      const page = await crawlPage(db, url, parents, { base, refetch, fetch, log }, report);
      report.pages++;
      for (const child of page.children) queue.push([child, [...page.parents, page.title]]);
    } catch (error) {
      report.failed.push(`- [ ] ${[...parents, url].join(" > ")}: ${error instanceof Error ? error.message : error}`);
    }
  }
  return report;
}

async function crawlPage(
  db: Database,
  url: string,
  parents: string[],
  options: Required<Pick<CrawlOptions, "base" | "refetch" | "fetch" | "log">>,
  report: CrawlReport,
) {
  const [stored] = await db.select().from(regelwiki).where(eq(regelwiki.url, url));
  const input = stored && !options.refetch ? stored.html : await options.fetch(url);
  const { title, body, children, html } = parsePage(input, url, options.base);
  const path = [...parents, title].join(" > ");
  options.log(path);
  const row = { url, title, body, html, children, parents };

  if (!stored) {
    report.articleNotFound.push(`- [ ] ${path} (${url})`);
    await db.insert(regelwiki).values(row);
    return row;
  }
  const sameTitle = await exists(db, regelwiki.title, title);
  const sameBody = await exists(db, regelwiki.body, body);
  await db.transaction(async (tx) => {
    if (!(sameTitle && sameBody)) {
      // The first copy is kept; Python failed on a second one with the same URL.
      await tx.insert(regelwikiBackup).values(stored).onConflictDoNothing();
      if (sameTitle) report.bodyNotMatching.push(`- [ ] ${path} (${url})`);
      else if (sameBody) report.titleNotMatching.push(`- [ ] ${path} (${url})`);
    }
    await tx.update(regelwiki).set(row).where(eq(regelwiki.url, url));
  });
  return row;
}

export function formatReport(report: CrawlReport): string {
  const sections: [string, string[]][] = [
    ["Body not matching", report.bodyNotMatching],
    ["Title not matching", report.titleNotMatching],
    ["Failed", report.failed],
  ];
  return [
    `${report.pages} pages, ${report.articleNotFound.length} new`,
    ...sections.filter(([, list]) => list.length > 0).map(([name, list]) => `\n${name} (${list.length}):\n${list.join("\n")}`),
  ].join("\n");
}
