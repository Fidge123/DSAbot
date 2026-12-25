import { abenteuerpunkte } from "./ability.ts";
import type { Eigenschaft, EntryOf, Gegenstand } from "./entry.ts";
import { ATTRIBUTE, columns, type GamePage, joined, toNumber, withHyphens } from "./page.ts";

const LEIT_SCHWELLE = new RegExp(`^(${ATTRIBUTE}(?:/${ATTRIBUTE})?) (\\d+)$`);
const VERWENDUNG =
  /^\*\*((?:Waffen|Rüstungs|Golem)herstellung[^*|]*|Veredelung von[^*|]*|Material für[^*|]*|Alchimistische Grundzutat)\*\*\n+([\s\S]*?)(?=\n+[➤↑])/gm;
const LABELLED = /^(?:\[?\*\*[^*|]+(?::\*\*|\*\*:)|➤|Regeltechnik:)/;
const STATS = /^(?:Preis|Gewicht|Strukturpunkte)\b|^(?:Name|Gegenstand) \|/m;
const REGELTECHNIK = /^\**Regeltechnik:\**\s*([\s\S]+?)\n\n(?:\*\*(?:Anmerkung|Preismultiplikator|Publik)|➤)/m;

type Stat = (name: string) => string | null;

const cells = (line = "") => line.split("|").map((cell) => cell.trim());

/** A table with one row is rendered as lines `name: value`, one with several as a line of names above lines of values. */
function readStats(lines: string[]): Stat {
  return (name) => {
    const line = lines.find((line) => line.startsWith(`${name}: `));
    if (line) return line.slice(name.length + 2);
    const header = lines.findIndex((line) => cells(line).includes(name));
    return cells(lines[header + 1])[cells(lines[header]).indexOf(name)] || null;
  };
}

export function readRuestkammer(
  page: GamePage,
): EntryOf<"waffe" | "ruestung" | "ausruestung" | "artefakt" | "buch" | "material"> | null {
  const { parents, fields, markdown } = page;
  const lines = markdown.replaceAll("**", "").split("\n");
  const stat = readStats(lines);
  const isWeapon = stat("RW") && stat("Preis") !== "je nach Waffe";
  switch (parents[1]) {
    case "Waffen":
      return isWeapon ? waffe(page, stat) : null;
    case "Rüstung":
      return stat("Rüstungsschutz") ? ruestung(page, stat) : null;
    case "Helme":
    case "Rüstungsteile":
      return ruestung(page, stat);
    case "Artefakte":
      return isWeapon && !fields.has("Wirkung") ? waffe(page, stat) : readArtefakt(page);
    case "Bücher":
      return stat("Preis") ? buch(page, stat) : null;
    case "Materialien":
      return stat("Material") ? material(page, stat) : null;
    case undefined:
    case "Ausrüstung":
    case "Ausrüstungspakete":
    case "Rüstungsausstattung":
    case "Waffenausrüstung":
      if (fields.has("Auslöser")) return readArtefakt(page);
      return stat("Rüstungsschutz") ? ruestung(page, stat) : ausruestung(page, lines, stat);
    default:
      return null;
  }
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
      kampftechnik: stat("Kampftechnik") ?? parents[2] ?? null,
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
      kategorie: parents[1] === "Rüstung" ? (parents[2] ?? name) : (parents[1] ?? null),
      rs: numberFrom("Rüstungsschutz", stat("Rüstungsschutz")),
      be: numberFrom("Belastungsstufe", stat("Belastungsstufe") ?? stat("Belastung (Stufe)")),
      abzuege: stat("zusätzliche Abzüge"),
      ...columns(stat, "Gewicht", "Preis"),
      komplexitaet: stat("Komplexität"),
      vorteil: textStarting("Rüstungsvorteil", "Waffenvorteil", "Helmvorteil"),
      nachteil: textStarting("Rüstungsnachteil", "Waffennachteil", "Helmnachteil"),
      anmerkung: text("Anmerkung"),
    },
  };
}

/** Without a label, below the title or below the stats. */
function beschreibung({ markdown, text }: GamePage) {
  const parts = markdown.split("\n\n");
  const end = parts.findIndex((part) => LABELLED.test(part));
  const unlabelled = parts.slice(0, end < 0 ? undefined : end).filter((part) => !part.startsWith("**") && !STATS.test(part));
  return joined(...unlabelled, text("Beschreibung"));
}

function gegenstaende(name: string, lines: string[], stat: Stat): Gegenstand[] {
  const start = lines.findIndex((line) => cells(line).includes("Preis"));
  if (start < 0) {
    const preis = stat("Preis") ?? stat("Kosten") ?? stat("Preismultiplikator");
    const gewicht = stat("Gewicht");
    if (!preis && !gewicht) return [];
    const strukturpunkte = stat("Strukturpunkte");
    return [{ name: stat("Gegenstand") ?? name, gewicht, strukturpunkte, preis, komplexitaet: stat("Komplexität") }];
  }
  const header = cells(lines[start]);
  const rows = lines.slice(start + 1, lines.indexOf("", start)).map(cells);
  return rows.map((row) => {
    const cell = (...names: string[]) => row[header.findIndex((label) => names.includes(label))] || null;
    return {
      name: row[0] ?? name,
      ...columns(cell, "Gewicht", "Preis"),
      strukturpunkte: cell("Strukturpunkte", "StP"),
      komplexitaet: cell("Komplexität"),
    };
  });
}

function ausruestung(page: GamePage, lines: string[], stat: Stat): EntryOf<"ausruestung"> {
  const { name, parents, markdown, text, textStarting } = page;
  return {
    table: "ausruestung",
    values: {
      kategorie: parents.at(-1) ?? null,
      beschreibung: beschreibung(page),
      regel: REGELTECHNIK.exec(markdown)?.[1] ?? text("Regel") ?? text("Wirkung"),
      geeignetFuer: text("Waffen") ?? text("Waffe") ?? text("Rüstungen"),
      anmerkung: textStarting("Anmerkung"),
    },
    gegenstaende: gegenstaende(name, lines, stat),
  };
}

export function readArtefakt(page: GamePage): EntryOf<"artefakt"> {
  const { parents, text, textStarting } = page;
  return {
    table: "artefakt",
    values: {
      kategorie: parents.at(-1) ?? null,
      beschreibung: joined(beschreibung(page), text("Aussehen")),
      ...columns(text, "Art", "Aufbewahrungsort", "Kosten"),
      wirkung: text("Wirkung") ?? text("Regeltechnik"),
      tradition: text("Tradition/Kirche"),
      aktivierung: text("Aktivierung") ?? text("Auslöser"),
      preis: text("Preis") ?? text("Wert"),
      ...abenteuerpunkte(text("Berufsgeheimnis")),
      anmerkung: textStarting("Anmerkung"),
    },
  };
}

function buch(page: GamePage, stat: Stat): EntryOf<"buch"> {
  const { text, textStarting, sections } = page;
  return {
    table: "buch",
    values: {
      ...columns(text, "Alternativtitel", "Art", "Format", "Erscheinungsdatum", "Exemplare", "Aufbewahrung", "Besonderheiten"),
      autor: textStarting("Autor"),
      seitenzahl: text("Seitenzahl") ?? text("Umfang"),
      verfuegbarkeit: text("Verfügbarkeit"),
      sprache: text("Sprache und Schrift"),
      inhaltsqualitaet: text("Inhaltsqualität"),
      legalitaet: text("Legalität"),
      ...columns(stat, "Gewicht", "Strukturpunkte"),
      preis: text("Wert") ?? stat("Preis"),
      komplexitaet: stat("Komplexität"),
      beschreibung: joined(beschreibung(page), text("Inhalt")),
      voraussetzungen: text("Studium-Voraussetzung"),
      regel: text("Regeltechnik"),
      anmerkung: joined(textStarting("Anmerkung", "Hinweis"), sections("Rekonstruktion", "Überlieferung")),
    },
  };
}

function material({ markdown }: GamePage, stat: Stat): EntryOf<"material"> {
  const verwendungen = [...markdown.matchAll(VERWENDUNG)].map(([, verwendung = "", text = ""]) => ({ verwendung, text }));
  const [kopf = ""] = markdown.split(VERWENDUNG);
  const notes = kopf.split("\n\n").filter((part) => LABELLED.test(part));
  const [, einheit = "", preis = null] = /^Preis( pro [^:]+)?: (.+)$/m.exec(kopf) ?? [];
  return {
    table: "material",
    values: {
      kategorie: stat("Materialkategorie") ?? stat("Metallkategorie"),
      verfuegbarkeit: stat("Verfügbarkeit"),
      preis: preis && `${preis}${einheit}`,
      talent: stat("Talent"),
      anmerkung: joined(...notes)?.replace("**Anmerkung:** ", "") ?? null,
    },
    verwendungen,
  };
}
