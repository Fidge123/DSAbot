import type { Detail, EntryOf } from "./entry.ts";
import type { GamePage } from "./page.ts";

const WURF_KATEGORIE = /^(?:\*\*)?(.+?) \(1W20\)(?:\*\*)?$/;
const WURF_ERGEBNIS = /^(?<von>\d+)(?: (?<name>[^:]+))?: (?<text>.+)$/;
const WURF_BEREICH = /^(?:\*\*)?(?<von>\d+)[-–](?<bis>\d+)(?:\):?|\*\* ·) ?(?<text>.+)$/;

function wurfergebnisse(markdown: string): Detail<"wurfergebnis">[] {
  const result: Detail<"wurfergebnis">[] = [];
  let kategorie: string | null = null;
  let last: Detail<"wurfergebnis"> | undefined;
  for (const line of markdown.split("\n")) {
    const header = WURF_KATEGORIE.exec(line)?.[1];
    const row = (kategorie === null ? WURF_ERGEBNIS : WURF_BEREICH).exec(line)?.groups;
    if (header) kategorie = header;
    else if (row?.von && row.text) {
      const { von, bis = von, name = null, text } = row;
      last = { kategorie, von: Number(von), bis: Number(bis), name, text };
      result.push(last);
    } else if (line === "") last = undefined;
    else if (last) last.text += ` ${line}`;
  }
  return result;
}

export function readWurftabelle({ name, parents, markdown, unparsed }: GamePage): EntryOf<"wurftabelle"> | null {
  const art = /Patzertabelle\b/.test(name) ? "patzer" : parents.at(-1) === "Kritische Erfolge" ? "kritisch" : null;
  if (!art) return null;
  const ergebnisse = wurfergebnisse(markdown);
  if (ergebnisse.length === 0) unparsed.push({ field: "Ergebnis (2W6)", value: "" });
  return { table: "wurftabelle", values: { art }, wurfergebnis: ergebnisse };
}
