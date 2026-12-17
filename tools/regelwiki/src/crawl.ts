import { setTimeout } from "node:timers/promises";
import { type Database, schema } from "@dsabot/db";
import { and, desc, eq, gt, inArray, isNull, lt } from "drizzle-orm";
import { DEFAULT_BASE, type ParsedPage, parsePage, sitemapUrls } from "./parse.ts";

const { regelwiki, regelwikiVersion } = schema;

export type Fetch = (url: string) => Promise<string | null>;

export interface Page {
  title: string;
  url: string;
}

export interface CrawlReport {
  date: Date;
  pages: number;
  added: Page[];
  changed: Page[];
  removed: Page[] | null;
  failed: { url: string; error: string }[];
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
const EXCLUDED = ["/", "/test_auswahl.html", "/test_detail.html", ...TEMPLATE_DEMOS.map((name) => `/${name}.html`)];

export async function fetchPage(url: string): Promise<string | null> {
  await setTimeout(250);
  const response = await fetch(url, {
    headers: { "user-agent": "DSAbot regelwiki crawler (+https://github.com/Fidge123/DSAbot)" },
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`GET ${url}: ${response.status}`);
  if (!response.redirected) return response.text();
  // The wiki redirects an entry that no longer exists to its search.
  if (new URL(response.url).pathname === "/suche.html") return null;
  throw new Error(`GET ${url}: redirected to ${response.url}`);
}

async function store(db: Database, url: string, page: ParsedPage): Promise<"added" | "changed" | null> {
  return db.transaction(async (tx) => {
    const now = new Date();
    const [stored] = await tx.select().from(regelwiki).where(eq(regelwiki.url, url));
    const [latest] = await tx
      .select({ textHash: regelwikiVersion.textHash })
      .from(regelwikiVersion)
      .where(eq(regelwikiVersion.url, url))
      .orderBy(desc(regelwikiVersion.seenFrom))
      .limit(1);
    const values = { title: page.title, body: page.body, parents: page.parents, lastSeen: now, removedAt: null };
    await tx
      .insert(regelwiki)
      .values({ url, ...values })
      .onConflictDoUpdate({ target: regelwiki.url, set: values });

    const changed = latest?.textHash !== page.textHash;
    if (changed) {
      const version = { url, seenFrom: now, changedAfter: stored?.lastSeen ?? null, textHash: page.textHash, html: page.html };
      await tx.insert(regelwikiVersion).values(version);
    }
    if (!stored || stored.removedAt) return "added";
    return changed ? "changed" : null;
  });
}

export async function crawl(db: Database, fetch: Fetch = fetchPage, base = DEFAULT_BASE): Promise<CrawlReport> {
  const report: CrawlReport = { date: new Date(), pages: 0, added: [], changed: [], removed: null, failed: [] };
  const { origin } = new URL(base);
  const queue = new Set(
    sitemapUrls((await fetch(new URL("sitemap.xml", base).href)) ?? "").filter((url) => {
      const { origin: other, pathname } = new URL(url);
      return other === origin && !EXCLUDED.includes(pathname);
    }),
  );
  if (queue.size === 0) throw new Error("the sitemap lists no pages");

  for (const url of queue) {
    try {
      const html = await fetch(url);
      if (html === null) continue;
      const page = parsePage(html, url);
      if ([...page.parents, page.title][0] === WDV) continue;
      for (const link of page.links) queue.add(link);
      const change = await store(db, url, page);
      report.pages++;
      if (change) report[change].push({ title: page.title, url });
    } catch (error) {
      report.failed.push({ url, error: error instanceof Error ? error.message : String(error) });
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
