import { appendFile, readFile, writeFile } from "node:fs/promises";
import http from "node:http";
import https from "node:https";
import { setTimeout } from "node:timers/promises";
import { type Database, schema } from "@dsabot/db";
import { and, asc, eq, sql } from "drizzle-orm";
import { USER_AGENT } from "./crawl.ts";
import { parsePage, textHash } from "./parse.ts";

const { regelwiki, regelwikiVersion } = schema;

export interface Capture {
  url: string;
  timestamp: string;
  digest: string;
}

export interface Archive {
  capture(capture: Capture): Promise<string>;
  resolve(url: string): Promise<string | null>;
}

interface Dated {
  title: string;
  url: string;
  changedAfter: Date;
  seenFrom: Date;
}

export interface WaybackReport {
  pages: number;
  imported: number;
  versions: number;
  requests: number;
  unmapped: { url: string; captures: number }[];
  eraChanges: Dated[];
  failed: { url: string; error: string }[];
  coverage: { title: string; url: string; captures: number; first: Date | null; gap: [Date, Date] | null }[];
}

interface Run {
  first: Capture;
  last: Capture;
}

interface Text {
  textHash: string;
  html: string;
}

const PREFIXES = ["ulisses-regelwiki.de/", "dsa.ulisses-regelwiki.de/"];
const HOSTS = ["ulisses-regelwiki.de", "dsa.ulisses-regelwiki.de"];
const ARCHIVE = "https://web.archive.org";
const PAUSE = 1000;
const BACKOFF = 60_000;
const RETRIES = 5;
const MAX_REDIRECTS = 5;
const PROGRESS_EVERY = 100;

const at = (timestamp: string) => new Date(timestamp.replace(/^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)$/, "$1-$2-$3T$4:$5:$6Z"));

export const archiveUrl = ({ url, timestamp }: Capture) => `${ARCHIVE}/web/${timestamp}id_/${url}`;

interface Reply {
  status: number;
  location: string | undefined;
  body: string;
}

// The archive blocks the requests of fetch as bot traffic, but not those of node:http.
function request(url: string): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const client = url.startsWith("https:") ? https : http;
    const req = client.get(url, { headers: { "user-agent": USER_AGENT }, timeout: 120_000 }, (response) => {
      const chunks: Buffer[] = [];
      response
        .on("data", (chunk: Buffer) => chunks.push(chunk))
        .on("end", () =>
          resolve({
            status: response.statusCode ?? 0,
            location: response.headers.location,
            body: Buffer.concat(chunks).toString("utf8"),
          }),
        )
        .on("error", reject);
    });
    req.on("timeout", () => req.destroy(new Error("timeout"))).on("error", reject);
  });
}

async function retrying<T>(url: string, attempt: () => Promise<T>): Promise<T> {
  for (let n = 0; ; n++) {
    await setTimeout(PAUSE);
    try {
      return await attempt();
    } catch (error) {
      const reason = error instanceof Error ? `${error.message}${error.cause ? ` (${error.cause})` : ""}` : String(error);
      if (n === RETRIES) throw new Error(`GET ${url}: ${reason}`);
      console.log(`GET ${url}: ${reason}, waiting ${(BACKOFF * 2 ** n) / 1000} s`);
      await setTimeout(BACKOFF * 2 ** n);
    }
  }
}

const unavailable = (status: number) => status === 429 || status >= 500;

export async function get(url: string): Promise<string> {
  let target = url;
  for (let redirects = 0; ; redirects++) {
    const reply = await retrying(target, async () => {
      const reply = await request(target);
      if (unavailable(reply.status)) throw new Error(String(reply.status));
      return reply;
    });
    if (reply.status === 200) return reply.body;
    if (!reply.location || reply.status < 300 || reply.status >= 400 || redirects === MAX_REDIRECTS) {
      throw new Error(`GET ${target}: ${reply.status}`);
    }
    target = new URL(reply.location, target).href;
  }
}

export const archive: Archive = {
  capture: (capture) => get(archiveUrl(capture)),
  async resolve(url) {
    const response = await retrying(url, async () => {
      const response = await fetch(url, {
        method: "HEAD",
        headers: { "user-agent": USER_AGENT },
        signal: AbortSignal.timeout(30_000),
      });
      if (response.status === 429) throw new Error(String(response.status));
      return response;
    });
    // The live site answers 500 for some pages of its template, every time.
    return response.ok ? response.url : null;
  },
};

export async function listCaptures(prefix: string, read = get): Promise<Capture[]> {
  const captures: Capture[] = [];
  let resumeKey: string | undefined;
  do {
    const query = new URLSearchParams({ url: prefix, matchType: "prefix", fl: "original,timestamp,digest" });
    query.append("filter", "statuscode:200");
    query.append("filter", "mimetype:text/html");
    query.set("output", "json");
    query.set("limit", "10000");
    query.set("showResumeKey", "true");
    if (resumeKey) query.set("resumeKey", resumeKey);
    const [, ...rows]: string[][] = JSON.parse((await read(`${ARCHIVE}/cdx/search/cdx?${query}`)) || "[]");
    resumeKey = undefined;
    for (const row of rows) {
      const [url = "", timestamp = "", digest = ""] = row;
      if (row.length === 3) captures.push({ url, timestamp, digest });
      if (row.length === 1) resumeKey = url;
    }
    console.log(`${prefix}: ${captures.length} captures`);
  } while (resumeKey);
  return captures;
}

export async function loadCaptures(file: string): Promise<Capture[]> {
  const saved = await readFile(file, "utf8").catch(() => null);
  if (saved !== null) return JSON.parse(saved);
  const captures = [];
  for (const prefix of PREFIXES) captures.push(...(await listCaptures(prefix)));
  await writeFile(file, JSON.stringify(captures));
  return captures;
}

export async function rememberRedirects(file: string, source: Archive): Promise<Archive> {
  const saved = await readFile(file, "utf8").catch(() => "");
  const known = new Map<string, string | null>(
    saved
      .split("\n")
      .filter(Boolean)
      .map((line) => JSON.parse(line)),
  );
  return {
    ...source,
    async resolve(url) {
      if (known.has(url)) return known.get(url) ?? null;
      const target = await source.resolve(url);
      known.set(url, target);
      await appendFile(file, `${JSON.stringify([url, target])}\n`);
      if (known.size % PROGRESS_EVERY === 0) console.log(`${known.size} old addresses looked up on the live site`);
      return target;
    },
  };
}

function site(url: string): URL | null {
  const parsed = URL.parse(url.startsWith("http") ? url : `https://${url}`);
  if (!parsed) return null;
  parsed.hostname = parsed.hostname.replace(/^www\./, "");
  return HOSTS.includes(parsed.hostname) ? parsed : null;
}

function pathKey(url: URL): string {
  const search = new URLSearchParams(url.search).toString();
  return `${url.pathname.replace(/^\/index\.php\//, "/")}${search ? `?${search}` : ""}`;
}

const nameKey = (name: string) =>
  name
    .toLowerCase()
    .replaceAll("ß", "ss")
    .replace(/[äöü]/g, (umlaut) => ({ ä: "a", ö: "o", ü: "u" })[umlaut] ?? umlaut)
    .replace(/([aou])e/g, "$1")
    .replace(/[^a-z0-9]/g, "");

function era(url: URL): string {
  if (url.hostname === "dsa.ulisses-regelwiki.de") return url.hostname;
  return url.pathname.startsWith("/index.php/") ? "ulisses-regelwiki.de/index.php" : url.hostname;
}

function pageFinder(urls: string[], resolve: Archive["resolve"] | null): (original: string) => Promise<string | null> {
  const byPath = new Map<string, string>();
  const byName = new Map<string, string[]>();
  const known = new Map<string, string | null>();
  for (const url of urls) {
    const parsed = new URL(url);
    byPath.set(pathKey(parsed), url);
    const [name] = parsed.searchParams.values();
    if (name) byName.set(nameKey(name), [...(byName.get(nameKey(name)) ?? []), url]);
  }

  const lookUp = async (url: URL, key: string): Promise<string | null> => {
    const page = byPath.get(key);
    if (page || url.search !== "" || !url.pathname.endsWith(".html")) return page ?? null;
    const target = resolve && (await resolve(`https://ulisses-regelwiki.de${url.pathname}`));
    const redirected = target && site(target);
    if (redirected) return byPath.get(pathKey(redirected)) ?? null;
    const [, slug] = /^\/index\.php\/[^/_]+_([^/]+)\.html$/.exec(url.pathname) ?? [];
    const named = slug ? byName.get(nameKey(decodeURIComponent(slug))) : undefined;
    return named?.length === 1 ? (named[0] ?? null) : null;
  };

  return async (original) => {
    const url = site(original);
    if (!url) return null;
    const key = pathKey(url);
    if (!known.has(key)) known.set(key, await lookUp(url, key));
    return known.get(key) ?? null;
  };
}

function runs(captures: Capture[]): Run[] {
  const result: Run[] = [];
  for (const capture of captures) {
    const last = result.at(-1);
    if (last?.last.digest === capture.digest && last.last.url === capture.url) last.last = capture;
    else result.push({ first: capture, last: capture });
  }
  return result;
}

function widestGap(captures: Capture[]): [Date, Date] | null {
  let gap: [Date, Date] | null = null;
  for (let i = 1; i < captures.length; i++) {
    const from = at(captures[i - 1]?.timestamp ?? "");
    const to = at(captures[i]?.timestamp ?? "");
    if (!gap || to.getTime() - from.getTime() > gap[1].getTime() - gap[0].getTime()) gap = [from, to];
  }
  return gap;
}

export async function importHistory(
  db: Database,
  captures: Capture[],
  source = archive,
  title?: string,
): Promise<WaybackReport> {
  const report: WaybackReport = {
    pages: 0,
    imported: 0,
    versions: 0,
    requests: 0,
    unmapped: [],
    eraChanges: [],
    failed: [],
    coverage: [],
  };
  const pages = await db
    .select({ url: regelwiki.url, title: regelwiki.title })
    .from(regelwiki)
    .orderBy(sql`${regelwiki.url} collate "C"`);
  // A trial with one title skips the live site's redirects, which the full import asks for thousands of URLs.
  const find = pageFinder(
    pages.map((page) => page.url),
    title ? null : source.resolve,
  );

  const timelines = new Map<string, Capture[]>();
  const unmapped = new Map<string, number>();
  for (const capture of captures) {
    const page = await find(capture.url);
    if (page) timelines.set(page, [...(timelines.get(page) ?? []), capture]);
    else unmapped.set(capture.url, (unmapped.get(capture.url) ?? 0) + 1);
  }
  console.log(`${captures.length} captures of ${timelines.size} pages, ${unmapped.size} archived URLs without a page`);
  if (!title)
    report.unmapped = [...unmapped].map(([url, count]) => ({ url, captures: count })).sort((a, b) => (a.url < b.url ? -1 : 1));

  const firstVersions = new Map(
    (
      await db
        .selectDistinctOn([regelwikiVersion.url])
        .from(regelwikiVersion)
        .orderBy(regelwikiVersion.url, asc(regelwikiVersion.seenFrom))
    ).map((version) => [version.url, version]),
  );

  for (const page of pages) {
    if (title && page.title.toLowerCase() !== title.toLowerCase()) continue;
    const timeline = (timelines.get(page.url) ?? []).sort(
      (a, b) => a.timestamp.localeCompare(b.timestamp) || a.url.localeCompare(b.url),
    );
    report.coverage.push({
      ...page,
      captures: timeline.length,
      first: timeline[0] ? at(timeline[0].timestamp) : null,
      gap: widestGap(timeline),
    });
    const crawled = firstVersions.get(page.url);
    if (!crawled || crawled.source === "wayback") continue;
    const before = timeline.filter((capture) => at(capture.timestamp) < crawled.seenFrom);
    if (before.length === 0) continue;

    report.pages++;
    const imported = await importPage(db, page, runs(before), crawled, source, report);
    if (imported) report.imported++;
    if (report.pages % PROGRESS_EVERY === 0) {
      console.log(`${report.pages} pages with captures, ${report.versions} versions, ${report.requests} requests`);
    }
  }
  return report;
}

async function importPage(
  db: Database,
  page: { url: string; title: string },
  runs: Run[],
  crawled: typeof regelwikiVersion.$inferSelect,
  source: Archive,
  report: WaybackReport,
): Promise<boolean> {
  const texts = new Map<number, Text | null>();
  const text = async (i: number): Promise<Text | null> => {
    if (!texts.has(i)) {
      const capture = runs[i]?.first as Capture;
      report.requests++;
      try {
        const { textHash, html } = parsePage(await source.capture(capture), capture.url);
        texts.set(i, { textHash, html });
      } catch (error) {
        report.failed.push({ url: archiveUrl(capture), error: error instanceof Error ? error.message : String(error) });
        texts.set(i, null);
      }
    }
    return texts.get(i) ?? null;
  };
  const usable = async (indices: number[]) => {
    for (const i of indices) if (await text(i)) return i;
    return undefined;
  };
  const between = (lo: number, hi: number) => {
    const mid = Math.floor((lo + hi) / 2);
    return [...Array(hi - lo - 1).keys()].map((i) => lo + 1 + i).sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid));
  };

  const changes: [number, number][] = [];
  const split = async (lo: number, hi: number): Promise<void> => {
    if ((await text(lo))?.textHash === (await text(hi))?.textHash) return;
    const mid = await usable(between(lo, hi));
    if (mid === undefined) {
      changes.push([lo, hi]);
      return;
    }
    await split(lo, mid);
    await split(mid, hi);
  };

  const first = await usable([...runs.keys()]);
  if (first === undefined) return false;
  const last = (await usable([...runs.keys()].reverse())) ?? first;
  await split(first, last);

  const version = async (i: number, after: number | null) => {
    const run = runs[i] as Run;
    const { textHash, html } = (await text(i)) as Text;
    return {
      url: page.url,
      seenFrom: at(run.first.timestamp),
      changedAfter: after === null ? null : at((runs[after] as Run).last.timestamp),
      source: "wayback" as const,
      originalUrl: run.first.url,
      textHash,
      html,
    };
  };
  const versions = [await version(first, null)];
  for (const [lo, hi] of changes) versions.push(await version(hi, lo));

  const eraOf = (capture: Capture) => era(site(capture.url) as URL);
  for (const [lo, hi] of changes) {
    if (eraOf((runs[lo] as Run).last) !== eraOf((runs[hi] as Run).first)) {
      report.eraChanges.push({
        ...page,
        changedAfter: at((runs[lo] as Run).last.timestamp),
        seenFrom: at((runs[hi] as Run).first.timestamp),
      });
    }
  }

  const newest = versions.at(-1) as (typeof versions)[number];
  const lastSeen = at((runs[last] as Run).last.timestamp);
  const crawledHash = textHash(page.title, crawled.html);
  const same = newest.textHash === crawledHash;
  if (!same && eraOf((runs[last] as Run).last) !== "dsa.ulisses-regelwiki.de") {
    report.eraChanges.push({ ...page, changedAfter: lastSeen, seenFrom: crawled.seenFrom });
  }
  report.versions += versions.length;
  // The crawled version keeps its HTML, which the game data is read from.
  const { seenFrom, changedAfter, originalUrl } = newest;
  const update = same
    ? { seenFrom, changedAfter, originalUrl, source: "wayback" as const, textHash: crawledHash }
    : { changedAfter: lastSeen, textHash: crawledHash };
  if (same) versions.pop();
  await db.transaction(async (tx) => {
    await tx
      .update(regelwikiVersion)
      .set(update)
      .where(and(eq(regelwikiVersion.url, page.url), eq(regelwikiVersion.seenFrom, crawled.seenFrom)));
    if (versions.length > 0) await tx.insert(regelwikiVersion).values(versions);
  });
  return true;
}
