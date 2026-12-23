import { readBlocks } from "../parse.ts";
import type { Eigenschaft, EntryOf } from "./entry.ts";
import { ATTRIBUTE, type GamePage, toNumber } from "./page.ts";

const STAT_LINE = /^([^:|]+): (.+)$/;
const LEIT_SCHWELLE = new RegExp(`^(${ATTRIBUTE}(?:/${ATTRIBUTE})?) (\\d+)$`);

function readStats(markdown: string): Map<string, string> {
  const result = new Map<string, string>();
  const add = (key: string | undefined, value: string | undefined) => {
    if (key && value && !result.has(key)) result.set(key, value);
  };
  const lines = markdown.split("\n").map((line) => line.replaceAll("**", "").trim());
  lines.forEach((line, i) => {
    const keys = line.split("|").map((cell) => cell.trim());
    if (keys.length > 2) {
      const values = lines[i + 1]?.split("|").map((cell) => cell.trim()) ?? [];
      for (const [j, key] of keys.entries()) add(key, values[j]);
    } else {
      const [, key, value] = STAT_LINE.exec(line) ?? [];
      add(key, value);
    }
  });
  return result;
}

export function readAusruestung(page: GamePage): EntryOf<"waffe" | "ruestung"> | null {
  const stats = readStats(readBlocks(page.html));
  if (page.parents[1] === "Waffen" && stats.has("RW") && stats.get("Preis") !== "je nach Waffe") return waffe(page, stats);
  if (page.parents[1] === "Rüstung" && stats.has("Rüstungsschutz")) return ruestung(page, stats);
  return null;
}

const normalized = (stats: Map<string, string>) => (key: string) => stats.get(key)?.replace(/[–−]/g, "-") ?? "";

function waffe(page: GamePage, stats: Map<string, string>): EntryOf<"waffe"> {
  const { url, name, parents, unparsed, text, findLabel, parseNumber, parseSingleNumber } = page;
  const stat = normalized(stats);
  const ls = stat("L+S");
  const [, leiteigenschaft, , , schwelle] = LEIT_SCHWELLE.exec(ls) ?? [];
  if (!leiteigenschaft && !["", "-", "keine"].includes(ls)) unparsed.push({ field: "L+S", value: ls });
  const [at = stat("AT-Mod") || stat("AT-MOD"), pa = stat("PA-Mod")] = stats.has("AT/PA-Mod")
    ? stat("AT/PA-Mod").split("/")
    : [];
  return {
    table: "waffe",
    values: {
      url,
      name,
      kampftechnik: stats.get("Kampftechnik") ?? parents[2] ?? null,
      tp: stats.get("TP") ?? null,
      leiteigenschaft: leiteigenschaft ? (leiteigenschaft.split("/") as Eigenschaft[]) : null,
      schadensschwelle: toNumber(schwelle),
      attackeMod: parseNumber("AT-Mod", at.trim()),
      paradeMod: parseNumber("PA-Mod", pa.trim()),
      reichweite: stats.get("RW") ?? null,
      ladezeit: parseSingleNumber("LZ", stat("LZ")),
      munition: stats.get("Munition") ?? null,
      gewicht: stats.get("Gewicht") ?? null,
      laenge: stats.get("Länge") ?? null,
      preis: stats.get("Preis") ?? null,
      komplexitaet: stats.get("Komplexität") ?? null,
      vorteil: text(findLabel("Waffenvorteil")),
      nachteil: text(findLabel("Waffennachteil")),
      anmerkung: text(findLabel("Anmerkung")),
    },
  };
}

function ruestung(page: GamePage, stats: Map<string, string>): EntryOf<"ruestung"> {
  const { url, name, parents, text, findLabel, parseNumber } = page;
  const stat = normalized(stats);
  return {
    table: "ruestung",
    values: {
      url,
      name,
      kategorie: parents[2] ?? null,
      rs: parseNumber("Rüstungsschutz", stat("Rüstungsschutz")),
      be: parseNumber("Belastungsstufe", stat(stats.has("Belastungsstufe") ? "Belastungsstufe" : "Belastung (Stufe)")),
      abzuege: stats.get("zusätzliche Abzüge") ?? null,
      gewicht: stats.get("Gewicht") ?? null,
      preis: stats.get("Preis") ?? null,
      komplexitaet: stats.get("Komplexität") ?? null,
      vorteil: text(findLabel("Rüstungsvorteil", "Waffenvorteil")),
      nachteil: text(findLabel("Rüstungsnachteil", "Waffennachteil")),
      anmerkung: text("Anmerkung"),
    },
  };
}
