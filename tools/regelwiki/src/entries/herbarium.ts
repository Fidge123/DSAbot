import type { EntryOf } from "./entry.ts";
import { type GamePage, herkunft, joined, list, toNumber } from "./page.ts";

const STUFE = /^(\d{1,6})(?: \([\d/]+\))?$/;
const SCHWIERIGKEIT = /^(?:\+\/-)?([+-]?\d{1,6})(?![\d/])/;
const SUCHSCHWIERIGKEIT = /Suchschwierigkeit:_? (\S+)/;
const ANWENDUNGEN = /^\d+(?:\/\d+){5}$/;
const AP_WERT = /^(\d{1,6}) AP\b/;
const QUALITAETSSTUFE = /^(?:- )?([1-6])[.:] ?(.*)$/;

const firstLine = (value: string) => value.split("\n")[0] ?? "";
const schwierigkeit = (value: string) => toNumber(SCHWIERIGKEIT.exec(firstLine(value).replace(/[–−]/g, "-"))?.[1]);

const stufe = ({ parse, text }: GamePage, label: string) =>
  /\bQS\b/.test(text(label) ?? "") ? null : parse(label, (value) => toNumber(STUFE.exec(value)?.[1]));

function qualitaetsstufen(fields: Map<string, string>, label: string): string[] | null {
  const items: string[] = [];
  for (const line of (fields.get(label) ?? "").split("\n").filter((line) => line !== "")) {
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

function berufsgeheimnis({ findLabel, parseOptional, text }: GamePage) {
  const label = findLabel("AP-Wert");
  return { apWert: parseOptional(label, (value) => toNumber(AP_WERT.exec(value)?.[1])), apWertText: text(label) };
}

function rezept(page: GamePage) {
  const { fields, text, findLabel } = page;
  const { alternativeNamen, beschreibung } = herkunft(page);
  return {
    rezepttyp: list(fields.get("Rezepttyp")),
    alternativeNamen,
    beschreibung: text("Rezeptbeschreibung") ?? beschreibung,
    ingredienzien: text(findLabel("Typische Ingred")),
    ingredienzienKosten: text(findLabel("Kosten der Ingred")),
    labor: text("Labor"),
    brauvoraussetzungen: text("Voraussetzungen (Brauvorgang)"),
    ...berufsgeheimnis(page),
    hyperpotenteWirkung: text("Hyperpotente Wirkung"),
  };
}

export function readGift(page: GamePage): EntryOf<"gift"> {
  const { url, name, parents, text, findLabel, parseOptional } = page;
  const stufeLabel = findLabel("Stufe", "Giftstufe");
  return {
    table: "gift",
    values: {
      url,
      name,
      kategorie: parents[2] ?? null,
      stufe: stufe(page, stufeLabel),
      stufeText: text(stufeLabel),
      art: text("Art"),
      widerstand: text("Widerstand"),
      wirkung: text("Wirkung") ?? text("Typische Wirkung"),
      beginn: text("Beginn"),
      dauer: text("Dauer"),
      kosten: text("Kosten") ?? text(findLabel("Kosten (Kauf", "Wert", "Preis")),
      anmerkung: text("Anmerkung"),
      ...rezept(page),
      brauschwierigkeit: parseOptional("Brauschwierigkeit", schwierigkeit),
    },
  };
}

export function readKrankheit(page: GamePage): EntryOf<"krankheit"> {
  const { url, name, parents, text, findLabel, sections } = page;
  return {
    table: "krankheit",
    values: {
      url,
      name,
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
      ...herkunft(page),
      anmerkung: text(findLabel("Anmerkung")),
      ...berufsgeheimnis(page),
    },
  };
}

export function readElixier(page: GamePage): EntryOf<"elixier"> {
  const { url, name, fields, unparsed, text, findLabel, parse } = page;
  const label = findLabel("Qualitätsstufen");
  const stufen = qualitaetsstufen(fields, label);
  if (!stufen) unparsed.push({ field: label, value: fields.get(label) ?? "" });
  return {
    table: "elixier",
    values: {
      url,
      name,
      wirkung: text("Wirkung"),
      kosten: text(findLabel("Kaufpreis", "Einkaufspreis")),
      ...rezept(page),
      brauschwierigkeit: parse("Brauschwierigkeit", schwierigkeit),
      qualitaetsstufen: stufen,
    },
  };
}

export function readPflanze(page: GamePage): EntryOf<"pflanze"> {
  const { url, name, fields, text, findLabel, sections, parse, parseOptional } = page;
  const suche = findLabel("Suchschwierigkeit");
  return {
    table: "pflanze",
    values: {
      url,
      name,
      pflanzentyp: list(fields.get("Pflanzentyp")),
      ...herkunft(page),
      verbreitung: text("Verbreitung"),
      haeufigkeit: text("Verbreitung der Pflanze"),
      suchschwierigkeit: fields.has(suche)
        ? parse(suche, schwierigkeit)
        : schwierigkeit(SUCHSCHWIERIGKEIT.exec(fields.get("Verbreitung") ?? "")?.[1] ?? ""),
      bestimmungsschwierigkeit: parseOptional("Bestimmungsschwierigkeit", schwierigkeit),
      anwendungen: parseOptional("Anwendungen", (value) =>
        ANWENDUNGEN.test(firstLine(value)) ? firstLine(value).split("/").map(Number) : null,
      ),
      wirkung: text("Wirkung"),
      verarbeitet: text("Verarbeitet"),
      preis: text("Preis"),
      rezepte: text("Rezepte"),
      alltagsarzneien: text("Alltagsarzneien und Volksbrauchtum"),
      haltbarkeit: text("Haltbarkeit"),
      wissen: text(findLabel("Was weiß")) ?? sections("QS 1", "QS 2", "QS 3+"),
      anmerkung: text("Anmerkung"),
    },
  };
}
