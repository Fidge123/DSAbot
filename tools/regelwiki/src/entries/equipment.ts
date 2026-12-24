import { readBlocks } from "../parse.ts";
import type { Eigenschaft, EntryOf } from "./entry.ts";
import { ATTRIBUTE, type GamePage, toNumber, withHyphens } from "./page.ts";

const STAT_LINE = /^([^:|]+): (.+)$/;
const LEIT_SCHWELLE = new RegExp(`^(${ATTRIBUTE}(?:/${ATTRIBUTE})?) (\\d+)$`);

type Stat = (name: string) => string | null;

function readStats(markdown: string): Stat {
  const lines = markdown.replaceAll("**", "").split("\n");
  const cells = (line = "") => line.split("|").map((cell) => cell.trim());
  const stats = lines.flatMap((line, i) => {
    const names = cells(line);
    const values = cells(lines[i + 1]);
    if (names.length > 2) return names.map((name, j) => ({ name, value: values[j] }));
    const [, name = "", value] = STAT_LINE.exec(line.trim()) ?? [];
    return [{ name, value }];
  });
  return (name) => stats.find((stat) => stat.name === name && stat.value)?.value ?? null;
}

export function readAusruestung(page: GamePage): EntryOf<"waffe" | "ruestung"> | null {
  const stat = readStats(readBlocks(page.html));
  if (page.parents[1] === "Waffen" && stat("RW") && stat("Preis") !== "je nach Waffe") return waffe(page, stat);
  if (page.parents[1] === "Rüstung" && stat("Rüstungsschutz")) return ruestung(page, stat);
  return null;
}

function waffe(page: GamePage, stat: Stat): EntryOf<"waffe"> {
  const { parents, unparsed, text, findLabel, numberFrom, singleNumberFrom } = page;
  const ls = withHyphens(stat("L+S") ?? "");
  const [, leiteigenschaft, , , schwelle] = LEIT_SCHWELLE.exec(ls) ?? [];
  if (!leiteigenschaft && !["", "-", "keine"].includes(ls)) unparsed.push({ field: "L+S", value: ls });
  const [at, pa] = stat("AT/PA-Mod")?.split("/") ?? [stat("AT-Mod") ?? stat("AT-MOD"), stat("PA-Mod")];
  return {
    table: "waffe",
    values: {
      kampftechnik: parents[2] ?? null,
      tp: stat("TP"),
      leiteigenschaft: leiteigenschaft ? (leiteigenschaft.split("/") as Eigenschaft[]) : null,
      schadensschwelle: toNumber(schwelle),
      attackeMod: numberFrom("AT-Mod", at),
      paradeMod: numberFrom("PA-Mod", pa),
      reichweite: stat("RW"),
      ladezeit: singleNumberFrom("LZ", stat("LZ")),
      munition: stat("Munition"),
      gewicht: stat("Gewicht"),
      laenge: stat("Länge"),
      preis: stat("Preis"),
      komplexitaet: stat("Komplexität"),
      vorteil: text(findLabel("Waffenvorteil")),
      nachteil: text(findLabel("Waffennachteil")),
      anmerkung: text(findLabel("Anmerkung")),
    },
  };
}

function ruestung(page: GamePage, stat: Stat): EntryOf<"ruestung"> {
  const { name, parents, text, findLabel, numberFrom } = page;
  return {
    table: "ruestung",
    values: {
      kategorie: parents[2] ?? name,
      rs: numberFrom("Rüstungsschutz", stat("Rüstungsschutz")),
      be: numberFrom("Belastungsstufe", stat("Belastungsstufe") ?? stat("Belastung (Stufe)")),
      abzuege: stat("zusätzliche Abzüge"),
      gewicht: stat("Gewicht"),
      preis: stat("Preis"),
      komplexitaet: stat("Komplexität"),
      vorteil: text(findLabel("Rüstungsvorteil", "Waffenvorteil")),
      nachteil: text(findLabel("Rüstungsnachteil", "Waffennachteil")),
      anmerkung: text("Anmerkung"),
    },
  };
}
