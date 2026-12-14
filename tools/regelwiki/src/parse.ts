// The parsing of regelwiki/wiki_links.py: from a page to its title, its text as Markdown, and the pages it links to.
// BeautifulSoup's semantics are kept where they decide the result, so pages parse as they did in Python:
// `.text` joins the text below an element, `.string` is the text of an element with a single child,
// and an element that is missing fails the page, where Python raised an AttributeError.

import { strip } from "@dsabot/rules";
import minifyHtmlModule from "@minify-html/node";
import { type Cheerio, type CheerioAPI, load } from "cheerio";
import { type AnyNode, type Element, isTag, isText, Text } from "domhandler";

export const DEFAULT_BASE = "https://ulisses-regelwiki.de/";

export class PageError extends Error {}

export interface ParsedPage {
  title: string;
  body: string;
  children: string[];
  /** The minified page, which later runs parse again instead of fetching it. */
  html: string;
}

/**
 * Text left out of `.text`: BeautifulSoup skips scripts, styles and templates, and lxml drops the title of
 * a whole document pasted into a paragraph, which some pages have.
 */
const HIDDEN = new Set(["script", "style", "template", "title"]);

function textOf(node: AnyNode): string {
  if (isText(node)) return node.data;
  if (isTag(node)) return HIDDEN.has(node.name) ? "" : node.children.map(textOf).join("");
  if (node.type === "root") return node.children.map(textOf).join("");
  return "";
}

const text = (nodes: Cheerio<AnyNode>): string => nodes.toArray().map(textOf).join("");

/** `.string`: the text of the only child, recursively; null for anything else. */
function stringOf(node: AnyNode): string | null {
  if (!isTag(node) || node.children.length !== 1) return null;
  const [child] = node.children as [AnyNode];
  if (isText(child)) return child.data;
  return stringOf(child);
}

function first($: CheerioAPI, scope: Cheerio<AnyNode> | null, selector: string, what: string): Cheerio<Element> {
  const found = (scope ? scope.find(selector) : $(selector)).first() as Cheerio<Element>;
  if (found.length === 0) throw new PageError(`no ${what}`);
  return found;
}

/** `pre, post = s.split(stripped)`, which fails unless the stripped text occurs once. */
function around(full: string, stripped: string): [string, string] {
  const parts = full.split(stripped);
  if (parts.length !== 2) throw new PageError(`cannot split ${JSON.stringify(full)} around ${JSON.stringify(stripped)}`);
  return parts as [string, string];
}

function replaceWithText($: CheerioAPI, element: AnyNode, value: string): void {
  $(element).replaceWith(new Text(value));
}

/** Joins key and value with ": ", leaving out those without a single ASCII character. */
function colon(key: string, value: string): string {
  // biome-ignore lint/suspicious/noControlCharactersInRegex: the ASCII range, as in str.encode("ascii", errors="ignore")
  return [key, value].filter((el) => /[\u0000-\u007f]/u.test(el)).join(": ");
}

function spellContent($: CheerioAPI, body: Cheerio<Element>): string {
  for (const br of body.find("br").toArray()) replaceWithText($, br, "\n");
  for (const spalte of body.find("div.spalte1").toArray()) {
    const stripped = strip(textOf(spalte));
    if (stripped) replaceWithText($, spalte, `\n\n**${stripped}**`);
  }
  for (const line of body.find("div.body_einzeln").toArray()) {
    const full = textOf(line);
    const stripped = strip(full);
    if (stripped) {
      const [pre, post] = around(full, stripped);
      replaceWithText($, line, `\n\n${pre}**${stripped}**${post}\n\n`);
    }
  }
  return strip(text(body))
    .split("#")
    .map((part) => strip(part))
    .join("\n\n#");
}

function markText($: CheerioAPI, scope: Cheerio<Element>, selector: string, mark: string): void {
  for (const element of scope.find(selector).toArray()) {
    const full = textOf(element);
    const stripped = strip(full);
    if (stripped) {
      const [pre, post] = around(full, stripped);
      replaceWithText($, element, `${pre}${mark}${stripped}${mark}${post}`);
    }
  }
}

function content($: CheerioAPI, main: Cheerio<Element>): string {
  markText($, main, "strong, b", "**");
  markText($, main, "em, i", "_");

  let spell = "";
  const grid = main.find("div.grid").first();
  const box = grid.find("div.body").first();
  // A page without a spell box.
  if (grid.length > 0 && box.length > 0) {
    box.remove();
    spell = spellContent($, box);
  }

  const parts: string[] = [];
  for (const el of main.find("table, p").toArray()) {
    if (el.name === "table") {
      const table = $(el);
      const rows = table.find("tr").length;
      // The HTML parser adds a tbody that the page left out; lxml does not, and Python failed on such a table.
      const tbody = table.find("tbody").filter((_, node) => node.sourceCodeLocation?.startTag !== undefined);
      if (tbody.length === 0) throw new PageError("no tbody");
      const firstRow = first($, tbody.first(), "tr", "row");
      const columns = firstRow.find("th, td").length;
      if (rows === 2) {
        const headers = table
          .find("th")
          .toArray()
          .map((th) => strip(textOf(th)));
        const cells = firstRow.find("td").toArray();
        parts.push(
          cells
            .flatMap((cell, i) => (i < headers.length ? [colon(headers[i] as string, strip(textOf(cell)))] : []))
            .join("\n"),
        );
      }
      if (columns === 2) {
        parts.push(
          table
            .find("tr")
            .toArray()
            .map((row) => {
              const cells = $(row).find("th, td").toArray();
              if (cells.length < 2) throw new PageError("a row with fewer than two cells");
              return colon(strip(textOf(cells[0] as Element)), strip(textOf(cells[1] as Element)));
            })
            .join("\n"),
        );
      }
    }
    if (el.name === "p" && strip(textOf(el))) {
      for (const br of $(el).find("br").toArray()) replaceWithText($, br, "\n");
      parts.push(strip(textOf(el)));
    }
  }
  return [spell, ...parts].join("\n\n");
}

function valid(href: string | undefined): href is string {
  return href !== undefined && !href.includes("index.php") && !href.includes("#");
}

function children($: CheerioAPI, keepMain: boolean, base: string): string[] {
  first($, null, "header", "header").remove();
  first($, null, "footer", "footer").remove();
  $("form").remove();
  $("div.breadcrumb_boxed").remove();
  if (!keepMain) first($, null, "div#main", "main").remove();
  return $("a")
    .toArray()
    .map((a) => a.attribs.href)
    .filter(valid)
    .map((href) => base + href);
}

export function minifyHtml(html: string): string {
  // A CommonJS module with a native binding, so it has no named exports.
  return minifyHtmlModule.minify(Buffer.from(html), {}).toString();
}

/** Links of the navigation, where the crawl starts. */
export function categories(html: string, base = DEFAULT_BASE): string[] {
  const $ = load(html);
  return first($, first($, null, "header", "header"), "nav", "nav")
    .find("a")
    .toArray()
    .map((a) => a.attribs.href)
    .filter(valid)
    .map((href) => base + href);
}

export function parsePage(input: string, url: string, base = DEFAULT_BASE): ParsedPage {
  const $ = load(minifyHtml(input), { sourceCodeLocationInfo: true });
  const html = $.html();
  const header = $("div.header").first();
  const headerString = header.length > 0 ? stringOf(header[0] as Element) : null;
  let title: string;
  if (headerString !== null) {
    title = strip(headerString);
  } else {
    const titleString = stringOf(first($, null, "title", "title")[0] as Element);
    if (titleString === null) throw new PageError("no title");
    title = strip(titleString.split("- DSA Regel Wiki")[0] as string);
  }
  const body = content($, first($, null, "div#main", "main"));
  return { title, body, children: children($, url.includes("auswahl.html"), base), html };
}
