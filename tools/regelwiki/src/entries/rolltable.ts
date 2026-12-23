import { readBlocks } from "../parse.ts";
import type { EntryOf, Wurfergebnis } from "./entry.ts";
import type { GamePage } from "./page.ts";

const WURF_TABELLE = /^\**Ergebnis \(2W6\)/i;
const WURF_KATEGORIE = /^\*\*(.+?) \(1W20\)\*\*$/;
const WURF_ERGEBNIS = /^(?<von>\d+)(?: (?<name>[^:]+))?: (?<text>.+)$/;
const WURF_BEREICH = /^(?<von>\d+)-(?<bis>\d+)\):? ?(?<text>.+)$/;

function wurfergebnisse(markdown: string): Wurfergebnis[] {
  const result: Wurfergebnis[] = [];
  let kategorie: string | null | undefined;
  let last: Wurfergebnis | undefined;
  for (const line of markdown.split("\n").map((line) => line.trim())) {
    const header = WURF_KATEGORIE.exec(line);
    if (header || WURF_TABELLE.test(line)) {
      kategorie = header?.[1] ?? null;
      last = undefined;
      continue;
    }
    if (kategorie === undefined) continue;
    const row = (kategorie === null ? WURF_ERGEBNIS : WURF_BEREICH).exec(line)?.groups;
    if (row?.von && row.text) {
      const { von, bis = von, name = null, text } = row;
      last = { kategorie, von: Number(von), bis: Number(bis), name, text };
      result.push(last);
    } else if (line === "") last = undefined;
    else if (last) last.text += ` ${line}`;
    else kategorie = undefined;
  }
  return result;
}

export function readWurftabelle({ url, name, parents, html, unparsed }: GamePage): EntryOf<"wurftabelle"> | null {
  const art = /Patzertabelle\b/.test(name) ? "patzer" : parents.at(-1) === "Kritische Erfolge" ? "kritisch" : null;
  if (!art) return null;
  const ergebnisse = wurfergebnisse(readBlocks(html));
  if (ergebnisse.length === 0) unparsed.push({ field: "Ergebnis (2W6)", value: "" });
  return { table: "wurftabelle", values: { url, name, art }, ergebnisse };
}
