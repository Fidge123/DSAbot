import type { CrawlReport, Page } from "./crawl.ts";
import type { WaybackReport } from "./wayback.ts";

function section(name: string, lines: string[], listed = Number.POSITIVE_INFINITY): string[] {
  if (lines.length === 0) return [];
  const more = lines.length > listed ? [`… und ${lines.length - listed} weitere`] : [];
  return ["", `**${name} (${lines.length})**`, ...lines.slice(0, listed), ...more];
}

const plain = (value: string) => value.replaceAll("**", "").replace(/\s+/g, " ");
const short = (line: string) => (line.length > 80 ? `${line.slice(0, 80)}…` : line);

function difference(before: string, after: string): string {
  let same = 0;
  while (same < before.length && before[same] === after[same]) same++;
  const start = same > 60 ? same - 20 : 0;
  const part = (value: string) => `${start > 0 ? "…" : ""}${short(value.slice(start))}`;
  return `${part(before)} → ${part(after)}`;
}

const link = ({ title, url }: Page) => `- ${title}: <${url}>`;

export function formatReport(report: CrawlReport, listed?: number): string {
  const { date, pages, added, changed, removed, failed, fieldChanges, unparsed } = report;
  return [
    `**Regelwiki-Crawl vom ${date.toISOString().slice(0, 10)}:** ${pages} Seiten, ${added.length} neu, ` +
      `${changed.length} geändert, ${removed?.length ?? 0} entfernt, ${failed.length} fehlgeschlagen`,
    ...(removed || failed.length === 0 ? [] : ["Wegen fehlgeschlagener Seiten wurde keine Seite als entfernt markiert."]),
    ...section("Neu", added.map(link), listed),
    ...section("Geändert", changed.map(link), listed),
    ...section("Entfernt", (removed ?? []).map(link), listed),
    ...section(
      "Fehlgeschlagen",
      failed.map(({ url, error }) => `- <${url}>: ${error}`),
      listed,
    ),
    ...section(
      "Geänderte Werte",
      fieldChanges
        .filter(({ before, after }) => plain(before) !== plain(after))
        .map(({ title, field, before, after }) => `- ${title}: ${field} ${difference(plain(before), plain(after))}`),
      listed,
    ),
    ...section(
      "Nicht erkannt",
      unparsed.map(({ title, url, field, value }) => `- ${title}, ${field}: ${short(plain(value))} <${url}>`),
      listed,
    ),
  ].join("\n");
}

const day = (date: Date) => date.toISOString().slice(0, 10);

export function formatWaybackReport(report: WaybackReport): string {
  const { pages, imported, versions, requests, unmapped, eraChanges, failed, coverage } = report;
  const archived = coverage.filter((page) => page.captures > 0);
  return [
    `**Regelwiki-Archiv:** ${pages} Seiten mit Archivkopien vor dem ersten Crawl, ${imported} importiert, ` +
      `${versions} Versionen, ${requests} Archivkopien abgerufen`,
    ...section(
      "Nicht zugeordnet",
      unmapped.map(({ url, captures }) => `- <${url}>: ${captures} Kopien`),
    ),
    ...section(
      "Änderung beim Wechsel der Website, bitte prüfen",
      eraChanges.map(
        ({ title, url, changedAfter, seenFrom }) => `- ${title}: ${day(changedAfter)} – ${day(seenFrom)} <${url}>`,
      ),
    ),
    ...section(
      "Fehlgeschlagen",
      failed.map(({ url, error }) => `- <${url}>: ${error}`),
    ),
    ...section(
      "Abdeckung",
      archived.map(
        ({ title, url, captures, first, gap }) =>
          `- ${title}: ${captures} Kopien ab ${first ? day(first) : "–"}, größte Lücke ` +
          `${gap ? `${day(gap[0])} – ${day(gap[1])}` : "–"} <${url}>`,
      ),
    ),
    ...section("Ohne Archivkopie", coverage.filter((page) => page.captures === 0).map(link)),
  ].join("\n");
}
