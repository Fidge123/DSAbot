import type { CrawlReport, Page } from "./crawl.ts";

const LISTED = 25;

function section(name: string, lines: string[]): string[] {
  if (lines.length === 0) return [];
  const more = lines.length > LISTED ? [`… und ${lines.length - LISTED} weitere`] : [];
  return ["", `**${name} (${lines.length})**`, ...lines.slice(0, LISTED), ...more];
}

const link = ({ title, url }: Page) => `- ${title}: <${url}>`;

export function formatReport({ date, pages, added, changed, removed, failed, fieldChanges, unparsed }: CrawlReport): string {
  return [
    `**Regelwiki-Crawl vom ${date.toISOString().slice(0, 10)}:** ${pages} Seiten, ${added.length} neu, ` +
      `${changed.length} geändert, ${removed?.length ?? 0} entfernt, ${failed.length} fehlgeschlagen`,
    ...(removed ? [] : ["Wegen fehlgeschlagener Seiten wurde keine Seite als entfernt markiert."]),
    ...section("Neu", added.map(link)),
    ...section("Geändert", changed.map(link)),
    ...section("Entfernt", (removed ?? []).map(link)),
    ...section(
      "Fehlgeschlagen",
      failed.map(({ url, error }) => `- <${url}>: ${error}`),
    ),
    ...section(
      "Geänderte Werte",
      fieldChanges.map(({ title, field, before, after }) => `- ${title}: ${field} ${before} → ${after}`),
    ),
    ...section(
      "Nicht erkannt",
      unparsed.map(({ title, url, field, value }) => `- ${title}, ${field}: ${value} <${url}>`),
    ),
  ].join("\n");
}
