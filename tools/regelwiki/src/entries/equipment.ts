import type { Eigenschaft, EntryOf } from "./entry.ts";
import { ATTRIBUTE, columns, type GamePage, toNumber, withHyphens } from "./page.ts";

const LEIT_SCHWELLE = new RegExp(`^(${ATTRIBUTE}(?:/${ATTRIBUTE})?) (\\d+)$`);

type Stat = (name: string) => string | null;

/** A table with one row is rendered as lines `name: value`, one with several as a line of names above lines of values. */
function readStats(markdown: string): Stat {
  const lines = markdown.replaceAll("**", "").split("\n");
  const cells = (line = "") => line.split("|").map((cell) => cell.trim());
  return (name) => {
    const line = lines.find((line) => line.startsWith(`${name}: `));
    if (line) return line.slice(name.length + 2);
    const header = lines.findIndex((line) => cells(line).includes(name));
    return cells(lines[header + 1])[cells(lines[header]).indexOf(name)] || null;
  };
}

export function readAusruestung(page: GamePage): EntryOf<"waffe" | "ruestung"> | null {
  const stat = readStats(page.markdown);
  if (page.parents[1] === "Waffen" && stat("RW") && stat("Preis") !== "je nach Waffe") return waffe(page, stat);
  if (page.parents[1] === "Rüstung" && stat("Rüstungsschutz")) return ruestung(page, stat);
  return null;
}

function waffe(page: GamePage, stat: Stat): EntryOf<"waffe"> {
  const { parents, unparsed, textStarting, numberFrom, singleNumberFrom } = page;
  const ls = withHyphens(stat("L+S") ?? "");
  const [, leiteigenschaft, , , schwelle] = LEIT_SCHWELLE.exec(ls) ?? [];
  if (!leiteigenschaft && !["", "-", "keine"].includes(ls)) unparsed.push({ field: "L+S", value: ls });
  const [at, pa] = stat("AT/PA-Mod")?.split("/") ?? [stat("AT-Mod") ?? stat("AT-MOD"), stat("PA-Mod")];
  return {
    table: "waffe",
    values: {
      kampftechnik: parents[2] ?? null,
      ...columns(stat, "TP", "Munition", "Gewicht", "Preis"),
      leiteigenschaft: leiteigenschaft ? (leiteigenschaft.split("/") as Eigenschaft[]) : null,
      schadensschwelle: toNumber(schwelle),
      attackeMod: numberFrom("AT-Mod", at),
      paradeMod: numberFrom("PA-Mod", pa),
      reichweite: stat("RW"),
      ladezeit: singleNumberFrom("LZ", stat("LZ")),
      laenge: stat("Länge"),
      komplexitaet: stat("Komplexität"),
      vorteil: textStarting("Waffenvorteil"),
      nachteil: textStarting("Waffennachteil"),
      anmerkung: textStarting("Anmerkung"),
    },
  };
}

function ruestung(page: GamePage, stat: Stat): EntryOf<"ruestung"> {
  const { name, parents, text, textStarting, numberFrom } = page;
  return {
    table: "ruestung",
    values: {
      kategorie: parents[2] ?? name,
      rs: numberFrom("Rüstungsschutz", stat("Rüstungsschutz")),
      be: numberFrom("Belastungsstufe", stat("Belastungsstufe") ?? stat("Belastung (Stufe)")),
      abzuege: stat("zusätzliche Abzüge"),
      ...columns(stat, "Gewicht", "Preis"),
      komplexitaet: stat("Komplexität"),
      vorteil: textStarting("Rüstungsvorteil", "Waffenvorteil"),
      nachteil: textStarting("Rüstungsnachteil", "Waffennachteil"),
      anmerkung: text("Anmerkung"),
    },
  };
}
