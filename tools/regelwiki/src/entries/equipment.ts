import { abenteuerpunkte } from "./ability.ts";
import type { Detail, Eigenschaft, EntryOf } from "./entry.ts";
import { ATTRIBUTE, columns, type GamePage, joined, toNumber, withHyphens } from "./page.ts";

const LEIT_SCHWELLE = new RegExp(`^(${ATTRIBUTE}(?:/${ATTRIBUTE})?) (\\d+)$`);
const VERWENDUNG =
  /^\*\*((?:Waffen|Rüstungs|Golem)herstellung[^*|]*|Veredelung von[^*|]*|Material für[^*|]*|Alchimistische Grundzutat)\*\*\n+([\s\S]*?)(?=\n+[➤↑])/gm;
const LABELLED = /^(?:\*\*[^*|]+(?::\*\*|\*\*:)|➤|(?:Regeltechnik|Wirkung):)/;
const STATS = /^(?:Preis|Gewicht|Strukturpunkte)\b|^(?:Name|Gegenstand) \|/m;
const REGELTECHNIK =
  /^\**Regeltechnik:\**\s*([\s\S]+?)\n\n(?:\*\*(?:Art|Besonderheiten|Legalität|Preismultiplikator|Publik|Studium|Verfügbarkeit|Wert)|➤)/m;
const STUDIUM = /^Studiums?-?voraussetzung: (.+?)\.(?: |$)/i;
const BELOW_VALUE = /\n\n(?!- )([\s\S]+)/;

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
    default:
      if (fields.has("Auslöser")) return readArtefakt(page);
      return stat("Rüstungsschutz") ? ruestung(page, stat) : ausruestung(page, lines, stat);
  }
}

const anmerkung = ({ textStarting, sections }: GamePage) =>
  joined(textStarting("Anmerkung"), sections("Zustand", "Sammlerwert"));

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
      anmerkung: anmerkung(page),
    },
  };
}

function ruestung(page: GamePage, stat: Stat): EntryOf<"ruestung"> {
  const { name, parents, textStarting, numberFrom } = page;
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
      anmerkung: anmerkung(page),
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

const gegenstand = (name: string, stat: Stat): Detail<"gegenstand"> => ({
  name,
  gewicht: stat("Gewicht"),
  strukturpunkte: stat("Strukturpunkte") ?? stat("StP"),
  preis: stat("Preis") ?? stat("Kosten") ?? stat("Preismultiplikator"),
  komplexitaet: stat("Komplexität"),
});

function gegenstaende(name: string, lines: string[], stat: Stat): Detail<"gegenstand">[] {
  const start = lines.findIndex((line) => cells(line).includes("Preis"));
  if (start < 0) return [gegenstand(stat("Gegenstand") ?? name, stat)].filter(({ gewicht, preis }) => gewicht || preis);
  const [header = [], ...rows] = lines.slice(start, lines.indexOf("", start)).map(cells);
  return rows.map((row) => gegenstand(row[0] ?? name, (label) => row[header.indexOf(label)] || null));
}

function ausruestung(page: GamePage, lines: string[], stat: Stat): EntryOf<"ausruestung"> {
  const { name, parents, markdown, text, textStarting } = page;
  return {
    table: "ausruestung",
    values: {
      kategorie: parents.at(-1) ?? null,
      beschreibung: beschreibung(page),
      regel: REGELTECHNIK.exec(markdown)?.[1] ?? text("Regel"),
      geeignetFuer: text("Waffen") ?? text("Waffe") ?? text("Rüstungen"),
      anmerkung: textStarting("Anmerkung"),
    },
    gegenstand: gegenstaende(name, lines, stat),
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
  const { markdown, text, textStarting, sections } = page;
  const withDescription = (label: string) => text(label)?.split(BELOW_VALUE) ?? [];
  const [verfuegbarkeit = null, belowVerfuegbarkeit = null] = withDescription("Verfügbarkeit");
  const [besonderheiten = null, belowBesonderheiten = null] = withDescription("Besonderheiten");
  const [voraussetzungen, belowVoraussetzungen = null] = withDescription("Studium-Voraussetzung");
  return {
    table: "buch",
    values: {
      ...columns(text, "Alternativtitel", "Art", "Format", "Erscheinungsdatum", "Exemplare", "Aufbewahrung"),
      besonderheiten,
      autor: textStarting("Autor"),
      seitenzahl: text("Seitenzahl") ?? text("Umfang"),
      verfuegbarkeit,
      sprache: text("Sprache und Schrift"),
      inhaltsqualitaet: text("Inhaltsqualität"),
      legalitaet: text("Legalität"),
      ...columns(stat, "Gewicht", "Strukturpunkte"),
      preis: text("Wert") ?? stat("Preis"),
      komplexitaet: stat("Komplexität"),
      beschreibung: joined(beschreibung(page), text("Inhalt"), belowVerfuegbarkeit, belowBesonderheiten, belowVoraussetzungen),
      voraussetzungen: voraussetzungen ?? STUDIUM.exec(besonderheiten ?? "")?.[1] ?? null,
      regel: REGELTECHNIK.exec(markdown)?.[1] ?? null,
      anmerkung: joined(textStarting("Anmerkung"), sections("Überlieferung")),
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
    materialverwendung: verwendungen,
  };
}
