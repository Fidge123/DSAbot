import { abenteuerpunkte } from "./ability.ts";
import type { EntryOf } from "./entry.ts";
import { type GamePage, joined, list, namenUndBeschreibung, toNumber } from "./page.ts";

const STUFE = /^(\d{1,6})(?: \([\d/]+\))?$/;
const SCHWIERIGKEIT = /^(?:\+\/-)?([+-]?\d{1,6})(?![\d/])/;
const SUCHSCHWIERIGKEIT = /Suchschwierigkeit:_? (\S+)/;
const ANWENDUNGEN = /^\d+(?:\/\d+){5}$/;
const QUALITAETSSTUFE = /^(?:- )?([1-6])[.:] ?(.*)$/;

const firstLine = (value: string) => value.split("\n")[0] ?? "";
const schwierigkeit = (value: string) => toNumber(SCHWIERIGKEIT.exec(firstLine(value).replace(/[–−]/g, "-"))?.[1]);

const stufe = ({ parse, text }: GamePage, label: string) =>
  /\bQS\b/.test(text(label) ?? "") ? null : parse(label, (value) => toNumber(STUFE.exec(value)?.[1]));

function qualitaetsstufen(fields: Map<string, string>, value: string): string[] | null {
  const items: string[] = [];
  for (const line of value.split(/\n+/)) {
    const [, nr, text] = QUALITAETSSTUFE.exec(line) ?? [];
    if (Number(nr) === items.length + 1) items.push(text ?? "");
    else if (items.length > 0) items[items.length - 1] += `\n${line}`;
  }
  if (items.length === 0) {
    for (let nr = 1; nr <= 6; nr++) {
      const item = fields.get(`${nr}`) ?? fields.get(`QS ${nr}`);
      if (item !== undefined) items.push(item);
    }
  }
  return items.length === 6 ? items : null;
}

function rezept(page: GamePage) {
  const { fields, text, findLabel } = page;
  const { alternativeNamen, beschreibung } = namenUndBeschreibung(page);
  return {
    rezepttyp: list(fields.get("Rezepttyp")),
    alternativeNamen,
    beschreibung: text("Rezeptbeschreibung") ?? beschreibung,
    ingredienzien: text(findLabel("Typische Ingred")),
    ingredienzienKosten: text(findLabel("Kosten der Ingred")),
    labor: text("Labor"),
    brauvoraussetzungen: text("Voraussetzungen (Brauvorgang)"),
    ...abenteuerpunkte(text(findLabel("AP-Wert"))),
    hyperpotenteWirkung: text("Hyperpotente Wirkung"),
  };
}

export function readGift(page: GamePage): EntryOf<"gift"> {
  const { parents, text, findLabel, parseOptional } = page;
  const stufeLabel = findLabel("Stufe", "Giftstufe");
  const recipe = rezept(page);
  const kosten = text("Kosten") ?? text(findLabel("Kosten (Kauf", "Wert", "Preis"));
  const [preis = null, ...notes] = kosten?.split("\n\n") ?? [];
  return {
    table: "gift",
    values: {
      kategorie: parents[2] ?? null,
      stufe: stufe(page, stufeLabel),
      stufeText: text(stufeLabel),
      art: text("Art"),
      widerstand: text("Widerstand"),
      wirkung: text("Wirkung") ?? text("Typische Wirkung"),
      beginn: text("Beginn"),
      dauer: text("Dauer"),
      anmerkung: text("Anmerkung"),
      ...recipe,
      kosten: recipe.beschreibung ? kosten : preis,
      beschreibung: recipe.beschreibung ?? joined(...notes),
      brauschwierigkeit: parseOptional("Brauschwierigkeit", schwierigkeit),
    },
  };
}

export function readKrankheit(page: GamePage): EntryOf<"krankheit"> {
  const { parents, text, findLabel, sections } = page;
  return {
    table: "krankheit",
    values: {
      kategorie: parents[2] ?? null,
      stufe: stufe(page, "Stufe"),
      widerstand: text("Widerstand"),
      verlauf: text("Verlauf"),
      inkubationszeit: text("Inkubationszeit"),
      schaden: joined(text("Schaden"), sections("Gelungene Krankheitsprobe", "Misslungene Krankheitsprobe")),
      dauer: text("Dauer"),
      ursachen: text("Ursachen"),
      behandlung: text("Behandlung"),
      gegenmittel: text("Gegenmittel"),
      ...namenUndBeschreibung(page),
      anmerkung: text(findLabel("Anmerkung")),
      ...abenteuerpunkte(text(findLabel("AP-Wert"))),
    },
  };
}

export function readElixier(page: GamePage): EntryOf<"elixier"> {
  const { fields, text, findLabel, parse } = page;
  return {
    table: "elixier",
    values: {
      wirkung: text("Wirkung"),
      kosten: text(findLabel("Kaufpreis", "Einkaufspreis")),
      ...rezept(page),
      brauschwierigkeit: parse("Brauschwierigkeit", schwierigkeit),
      qualitaetsstufen: parse(findLabel("Qualitätsstufen"), (value) => qualitaetsstufen(fields, value)),
    },
  };
}

export function readPflanze(page: GamePage): EntryOf<"pflanze"> {
  const { fields, text, findLabel, sections, parseOptional } = page;
  const suche = findLabel("Suchschwierigkeit");
  return {
    table: "pflanze",
    values: {
      pflanzentyp: list(fields.get("Pflanzentyp")),
      ...namenUndBeschreibung(page),
      verbreitung: text("Verbreitung"),
      haeufigkeit: text("Verbreitung der Pflanze"),
      suchschwierigkeit:
        parseOptional(suche, schwierigkeit) ??
        schwierigkeit(SUCHSCHWIERIGKEIT.exec(fields.get("Verbreitung") ?? "")?.[1] ?? ""),
      bestimmungsschwierigkeit: parseOptional("Bestimmungsschwierigkeit", schwierigkeit),
      anwendungen: parseOptional("Anwendungen", (value) =>
        ANWENDUNGEN.test(firstLine(value)) ? firstLine(value).split("/").map(Number) : null,
      ),
      wirkung: joined(text("Wirkung"), sections("Verarbeitet")),
      preis: text("Preis"),
      rezepte: text("Rezepte"),
      alltagsarzneien: text("Alltagsarzneien und Volksbrauchtum"),
      haltbarkeit: text("Haltbarkeit"),
      wissen: text(findLabel("Was weiß")) ?? sections("QS 1", "QS 2", "QS 3+"),
      anmerkung: text("Anmerkung"),
    },
  };
}
