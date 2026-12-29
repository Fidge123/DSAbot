import { createHash } from "node:crypto";
import { type CheerioAPI, load } from "cheerio";
import { type AnyNode, type Element, isTag, isText } from "domhandler";

export const DEFAULT_BASE = "https://dsa.ulisses-regelwiki.de/";
// The search in the text rates a page by its share of matching sections, so a long list must not be a single one.
const MAX_SECTION = 1900;

export interface ParsedPage {
  title: string;
  parents: string[];
  body: string;
  html: string;
  textHash: string;
  links: string[];
}

// The wiki writes `#` for list items, which Discord would show as a heading.
const BULLET = "\uE000";

const BLOCK = new Set([
  "article",
  "blockquote",
  "div",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "hr",
  "li",
  "ol",
  "p",
  "section",
  "table",
  "ul",
]);

function tidy(text: string): string {
  return text
    .replace(/\uFEFF/g, "")
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter((line) => line !== "")
    .join("\n")
    .replace(/(?<!\\)\*{4}/g, "");
}

function mark(text: string, symbol: string): string {
  const [, before, core, after] = /^([\s\uE000]*)(.*?)([\s\uE000]*)$/s.exec(text) ?? [];
  return core ? `${before}${symbol}${core}${symbol}${after}` : text;
}

const bold = (text: string) => mark(text.replaceAll("**", ""), "**");

function inline(node: AnyNode): string {
  if (isText(node))
    return node.data
      .replace(/\s+/g, " ")
      .replaceAll("*", "\\*")
      .replace(/^ ?#/, (hash) => hash.replace("#", BULLET));
  if (!isTag(node)) return "";
  if (node.name === "br") return "\n";
  const inner = node.children.map(inline).join("");
  if (BLOCK.has(node.name)) return `\n${inner}\n`;
  if (node.name === "strong" || node.name === "b") return bold(inner);
  if (node.name === "em" || node.name === "i") return mark(inner, "_");
  return inner;
}

function paragraph(nodes: AnyNode[]): string {
  return tidy(nodes.map(inline).join(""))
    .replace(/^((?:\*\*|_)*)\uE000\s*/gm, "- $1")
    .replaceAll(BULLET, "#");
}

function cellText($: CheerioAPI, cell: Element): string {
  const lines = tidy(inline(cell).replaceAll(BULLET, " ")).split("\n");
  const links = new Set(
    $(cell)
      .find("a")
      .toArray()
      .map((link) => tidy(inline(link)).replaceAll("**", "")),
  );
  const linkList = lines.length > 1 && lines.every((line) => links.has(line.replaceAll("**", "")));
  return lines.join(linkList ? ", " : " ");
}

function pair(row: string[]): string {
  return row.filter((cell) => cell !== "").reduce((key, value) => `${key}${/:\**$/.test(key) ? " " : ": "}${value}`);
}

function sideBySide(values: string[][], spacers: number[]): string {
  const ends = [...spacers, Math.max(...values.map((row) => row.length))];
  return ends
    .flatMap((end, i) => values.map((row) => row.slice(i === 0 ? 0 : (spacers[i - 1] ?? 0) + 1, end)))
    .map((cells) => cells.filter((cell) => cell !== "").join(" "))
    .filter((line) => line !== "")
    .join("\n");
}

function table($: CheerioAPI, rows: Element[][], headed: boolean): string[] {
  if (rows.every((row) => row.length <= 1)) return rows.flat().flatMap((cell) => blocks($, cell.children));
  const values = rows.map((row) => row.map((cell) => cellText($, cell)));
  const width = Math.max(...values.map((row) => row.length));
  const spacers = [...Array(width).keys()].filter((i) => i > 0 && i < width - 1 && values.every((row) => !row[i]));
  if (!headed && spacers.length > 0) return [sideBySide(values, spacers)];
  for (const row of values) while (row.at(-1) === "") row.pop();
  const header = headed ? (values[0] ?? null) : null;
  const data = values.slice(header ? 1 : 0).filter((row) => row.length > 0);
  if (header && data.length === 1) {
    return [
      (data[0] ?? [])
        .map((value, i) => [header[i] ?? "", value])
        .filter(([, value]) => value !== "")
        .map(pair)
        .join("\n"),
    ];
  }
  const twoColumns = header?.length === 2 || (!header && data.every((row) => row.length <= 2));
  const lines = data.map((row) => (row.length === 1 ? bold(row[0] ?? "") : twoColumns ? pair(row) : row.join(" | ")));
  if (header?.length) lines.unshift(bold(twoColumns ? pair(header) : header.join(" | ")));
  return [lines.join("\n")];
}

function htmlTable($: CheerioAPI, element: Element): string[] {
  const rows = $(element)
    .find("tr")
    .toArray()
    .map((row) => $(row).children("th, td").toArray());
  const [first = []] = rows;
  return table($, rows, first.length > 1 && first.every((cell) => cell.name === "th"));
}

function collection($: CheerioAPI, element: Element): string[] {
  const rows = $(element)
    .children("li")
    .toArray()
    .map((item) => $(item).children(".attribute").toArray());
  return table($, rows, rows[0]?.every((cell) => cell.attribs["data-name"] === undefined) ?? false);
}

function list($: CheerioAPI, element: Element): string {
  return $(element)
    .children("li")
    .toArray()
    .map(
      (item, i) =>
        `${element.name === "ol" ? `${i + 1}.` : "-"} ${blocks($, item.children).join("\n").replace(/\n/g, "\n  ")}`,
    )
    .join("\n");
}

function box($: CheerioAPI, element: Element): string[] {
  const sections: string[] = [];
  let label: string | null = null;
  const flushLabel = () => {
    if (label !== null) sections.push(bold(label));
    label = null;
  };
  const value = (nodes: AnyNode[]) => {
    const [first = "", ...rest] = blocks($, nodes);
    if (label !== null) {
      sections.push(`${bold(label)} ${first}`.trim(), ...rest);
      label = null;
      return;
    }
    const text = [first, ...rest].join("\n");
    if (text === "") return;
    if (text.startsWith("- ") || sections.length === 0) sections.push(text);
    else sections.push(`${sections.pop()}\n${text}`);
  };
  for (const child of element.children) {
    if (!isTag(child)) {
      if (blocks($, [child]).length > 0) value([child]);
    } else if ($(child).hasClass("spalte1")) {
      flushLabel();
      label = tidy(inline(child));
    } else if ($(child).is(".line_separator") || ($(child).hasClass("body_einzeln") && $(child).children("a").length === 0)) {
      flushLabel();
      const heading = bold(tidy(inline(child)));
      if (heading !== "") sections.push(heading);
    } else {
      value(child.children);
    }
  }
  flushLabel();
  return sections;
}

function blocks($: CheerioAPI, nodes: AnyNode[]): string[] {
  const sections: string[] = [];
  let run: AnyNode[] = [];
  const flush = () => {
    sections.push(paragraph(run));
    run = [];
  };
  for (const node of nodes) {
    if (!isTag(node) || !BLOCK.has(node.name)) {
      run.push(node);
      continue;
    }
    flush();
    const grid = $(node).parent().hasClass("grid");
    if (/^h\d$/.test(node.name)) sections.push(bold(paragraph(node.children)));
    else if (node.name === "table") sections.push(...htmlTable($, node));
    else if ($(node).hasClass("collection")) sections.push(...collection($, node));
    else if (node.name === "ul" || node.name === "ol") sections.push(list($, node));
    else if (grid && $(node).hasClass("body")) sections.push(...box($, node));
    else if (!(grid && $(node).hasClass("header"))) sections.push(...blocks($, node.children));
  }
  flush();
  return sections.filter((section) => section !== "");
}

function fit(section: string): string[] {
  const parts = [""];
  for (const line of section.split("\n")) {
    const last = parts.length - 1;
    if (parts[last] === "") parts[last] = line;
    else if (`${parts[last]}\n${line}`.length <= MAX_SECTION) parts[last] += `\n${line}`;
    else parts.push(line);
  }
  return parts;
}

// Whitespace is left out, since captures of one text differ in the whitespace between tags.
export function textHash(title: string, html: string): string {
  const text = tidy(load(html).root().text()).replace(/\s+/g, "");
  return createHash("sha256").update(`${title}\n${text}`).digest("hex");
}

export function parsePage(input: string, url: string): ParsedPage {
  const $ = load(input);
  const main = $("div#main").first();
  if (main.length === 0) throw new Error("no main block");
  main.find("script, style, title, meta, link, noscript, form").remove();
  main
    .find("*")
    .contents()
    .filter((_, node) => node.type === "comment" || node.type === "directive")
    .remove();

  const crumbs = $(".mod_breadcrumb li:not(.sep)")
    .toArray()
    .map((item) => tidy($(item).text()))
    .filter((item) => item !== "" && item !== "DSA Regel-Wiki");
  const dynamic = new URL(url).search !== "";
  const title =
    (dynamic ? tidy(main.find("div.grid > div.header").first().text()) : crumbs.at(-1)) ||
    tidy($("head > title").text()).replace(/ - DSA Regel-Wiki$/, "");
  if (title === "") throw new Error("no title");

  const html = $.html(main);
  const heading = main.find("h1, h2, h3, h4, h5, h6").first();
  if (tidy(heading.text()) === title) heading.remove();
  main.find('[style*="display: flex"]').children().before(" ").after(" ");

  const { origin } = new URL(url);
  const base = URL.parse($("base[href]").attr("href") ?? "", url) ?? url;
  const links = new Set<string>();
  for (const a of main.find("a[href]").toArray()) {
    const target = URL.parse(a.attribs.href ?? "", base);
    if (target?.origin === origin && target.search !== "" && target.pathname.endsWith(".html")) {
      target.hash = "";
      target.search = new URLSearchParams(target.search).toString();
      links.add(target.href);
    }
  }

  return {
    title,
    parents: crumbs.at(-1) === title ? crumbs.slice(0, -1) : crumbs,
    body: blocks($, main.toArray()).flatMap(fit).join("\n\n"),
    html,
    textHash: textHash(title, html),
    links: [...links],
  };
}

export function sitemapUrls(xml: string): string[] {
  const $ = load(xml, { xml: true });
  return $("url > loc")
    .toArray()
    .map((loc) => $(loc).text().trim());
}

export function readBlocks(html: string): string {
  const $ = load(html, null, false);
  return blocks($, $.root().contents().toArray()).join("\n\n");
}

export function readText(html: string): string {
  return tidy(load(html).root().contents().toArray().map(inline).join(""));
}

const CREATURE_LABEL =
  "Anzahl|Beute|Flucht|Gewicht|Größe|Größenkategorie|Kampfverhalten|Schmerz \\+1(?: bei)?|Sonderfertigkeiten|Sonderregeln?|Talente|Typus|Vorteile/Nachteile";
const LABEL_WITHIN_LINE = new RegExp(` (${CREATURE_LABEL}): `, "g");
// The wiki does not always print these labels in bold.
const LABEL = [
  "AP-Wert|Anmerkung|Art|Beginn|Behandlung|Dauer|Gegenmittel|Inkubationszeit|Kampftechniken|Merkmal|Preis|Rezepte",
  "Publikation(?:en)?(?:\\(en\\))?|Regel|Schaden|Stufe|Typische Ingredienzien|Überdosierung|Ursachen|Verlauf|Volumen|Voraussetzung(?:en)?",
  "Beschreibung|Kosten|Waffennachteil|Widerstand|Wirkung",
  "Anrufungsschwierigkeit|Jagd|Sphärenkunde",
  CREATURE_LABEL,
].join("|");
const KNOWN_LABEL = new RegExp(`^(${LABEL})( \\([^)]*\\))?$`);
const KNOWN_BOLD_LABEL = new RegExp(`^\\*\\*(${LABEL})\\*\\*(?! ?[(:])`);
const RULE_HEADING = new RegExp(`^\\*\\*(?!(${LABEL}):?\\*\\*)`);
const LABEL_WITHIN_RULES = /^[*_]*(\d|Stufe|Art|Widerstand|Wirkung|Beginn|Dauer|Kosten|Anmerkung|Hinweis|\p{L}+-Regeln)/u;

const TABLE_HEADER = /^\*\*[^*]* \| [^*]*\*\*$/;

function labelled(line: string): { label: string | null; value: string } | null {
  if (TABLE_HEADER.test(line)) return null;
  const text = line.replace(/^\*\*[^*:]+\*\*$/, "$&:").replace(KNOWN_BOLD_LABEL, "**$1:**");
  const [start = "", ...rest] = text.split(":");
  const label = start.replace(/\\\*|\*\*|_/g, "").trim();
  if (rest.length > 0 && (line.startsWith("**") || KNOWN_LABEL.test(label))) {
    const endsBold = start.split("**").length % 2 === 0;
    const value = rest.join(":");
    return { label, value: (endsBold ? value.replace("**", "") : value).replace(/^[:\s]+/, "") };
  }
  return /^(\*\*|➤|MU \d)/.test(line) ? { label: null, value: "" } : null;
}

export function readLabels(markdown: string): Map<string, string> {
  const fields = new Map<string, string>();
  let label: string | null = null;
  for (const block of markdown.split("\n\n")) {
    let separator = "\n\n";
    const lines = block.replace(LABEL_WITHIN_LINE, (match, name) => (fields.has(name) ? match : `\n${name}: `)).split("\n");
    for (const line of lines) {
      let field = labelled(line);
      if (label?.startsWith("Sonderregel")) {
        const headings = (fields.get(label) ?? line).startsWith("**");
        if (LABEL_WITHIN_RULES.test(line) || (headings && RULE_HEADING.test(line))) field = null;
      }
      if (field) label = field.label;
      const value = field ? field.value : line;
      if (label !== null && value !== "") fields.set(label, [fields.get(label), value].filter(Boolean).join(separator));
      separator = "\n";
    }
  }
  return fields;
}

export function readGrid(html: string): Map<string, string> {
  const $ = load(html);
  const fields = new Map<string, string>();
  let label: string | null = null;
  for (const child of $("div.grid > div.body").first().children().toArray()) {
    if ($(child).is(".spalte1, .body_einzeln")) label = tidy($(child).text()).replace(/:$/, "");
    else if ($(child).hasClass("line_separator")) label = null;
    else if (label !== null) {
      const value = blocks($, child.children).join("\n\n");
      fields.set(label, [fields.get(label), value].filter(Boolean).join("\n\n"));
    }
  }
  return fields;
}
