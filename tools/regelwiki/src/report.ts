import type { CrawlReport, Page } from "./crawl.ts";
import type { WaybackReport } from "./wayback.ts";

const LISTED = 25;

function section(name: string, lines: string[]): string[] {
  if (lines.length === 0) return [];
  const more = lines.length > LISTED ? [`… und ${lines.length - LISTED} weitere`] : [];
  return ["", `**${name} (${lines.length})**`, ...lines.slice(0, LISTED), ...more];
}

const short = (value: string) => {
  const line = value.replace(/\s+/g, " ");
  return line.length > 80 ? `${line.slice(0, 80)}…` : line;
};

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
      fieldChanges.map(({ title, field, before, after }) => `- ${title}: ${field} ${short(before)} → ${short(after)}`),
    ),
    ...section(
      "Nicht erkannt",
      unparsed.map(({ title, url, field, value }) => `- ${title}, ${field}: ${value} <${url}>`),
    ),
  ].join("\n");
}

const day = (date: Date) => date.toISOString().slice(0, 10);

function fullSection(name: string, lines: string[]): string[] {
  return lines.length === 0 ? [] : ["", `**${name} (${lines.length})**`, ...lines];
}

export function formatWaybackReport(report: WaybackReport): string {
  const { pages, imported, versions, requests, unmapped, eraChanges, failed, coverage } = report;
  const archived = coverage.filter((page) => page.captures > 0);
  return [
    `**Regelwiki-Archiv:** ${pages} Seiten mit Archivkopien vor dem ersten Crawl, ${imported} importiert, ` +
      `${versions} Versionen, ${requests} Archivkopien abgerufen`,
    ...fullSection(
      "Nicht zugeordnet",
      unmapped.map(({ url, captures }) => `- <${url}>: ${captures} Kopien`),
    ),
    ...fullSection(
      "Änderung beim Wechsel der Website, bitte prüfen",
      eraChanges.map(
        ({ title, url, changedAfter, seenFrom }) => `- ${title}: ${day(changedAfter)} – ${day(seenFrom)} <${url}>`,
      ),
    ),
    ...fullSection(
      "Fehlgeschlagen",
      failed.map(({ url, error }) => `- <${url}>: ${error}`),
    ),
    ...fullSection(
      "Abdeckung",
      archived.map(
        ({ title, url, captures, first, gap }) =>
          `- ${title}: ${captures} Kopien ab ${first ? day(first) : "–"}, größte Lücke ` +
          `${gap ? `${day(gap[0])} – ${day(gap[1])}` : "–"} <${url}>`,
      ),
    ),
    ...fullSection("Ohne Archivkopie", coverage.filter((page) => page.captures === 0).map(link)),
  ].join("\n");
}
