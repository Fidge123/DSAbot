import { abenteuerpunkte } from "./ability.ts";
import type { EntryOf } from "./entry.ts";
import { columns, type GamePage, joined, list, namenUndBeschreibung } from "./page.ts";

const SUCHSCHWIERIGKEIT = /Suchschwierigkeit:_? (\S+)/;
const ANWENDUNGEN = /^\d+(?:\/\d+){5}$/;
const QUALITAETSSTUFE = /^(?:- )?\**(?:QS )?[1-6][.:]/m;

const firstLine = (value: string) => value.split("\n")[0] ?? "";

function qualitaetsstufen({ markdown, text, unparsed }: GamePage): string[] | null {
  const [, ...stufen] = markdown.split(QUALITAETSSTUFE).map((part) => part.split("\n\n")[0]?.replace(/^\**/, "").trim() ?? "");
  if (stufen.length === 6) return stufen;
  unparsed.push({ field: "Qualitätsstufen", value: text("Qualitätsstufen") ?? "" });
  return null;
}

function rezept(page: GamePage) {
  const { text, textStarting } = page;
  const names = namenUndBeschreibung(page);
  return {
    rezepttyp: list(text("Rezepttyp")),
    ...names,
    beschreibung: text("Rezeptbeschreibung") ?? names.beschreibung,
    ingredienzien: textStarting("Typische Ingred"),
    ingredienzienKosten: textStarting("Kosten der Ingred"),
    labor: text("Labor"),
    brauvoraussetzungen: text("Voraussetzungen (Brauvorgang)"),
    ...abenteuerpunkte(textStarting("AP-Wert")),
    hyperpotenteWirkung: text("Hyperpotente Wirkung"),
  };
}

const besonderheiten = ({ sections }: GamePage) => sections("Besonderheiten", "Besonderheit");

export function readGift(page: GamePage): EntryOf<"gift"> {
  const { parents, text, textStarting, singleNumberFrom } = page;
  const stufeText = textStarting("Stufe", "Giftstufe");
  const recipe = rezept(page);
  const kosten = text("Kosten") ?? textStarting("Kosten (Kauf", "Wert", "Preis");
  const [preis = null, ...notes] = kosten?.split("\n\n") ?? [];
  return {
    table: "gift",
    values: {
      kategorie: parents[2] ?? null,
      stufe: singleNumberFrom("Stufe", stufeText),
      stufeText,
      ...columns(text, "Art", "Widerstand", "Beginn", "Dauer"),
      wirkung: text("Wirkung") ?? text("Typische Wirkung"),
      anmerkung: joined(text("Anmerkung"), besonderheiten(page)),
      ...recipe,
      kosten: recipe.beschreibung ? kosten : preis,
      beschreibung: recipe.beschreibung ?? joined(...notes),
      brauschwierigkeit: singleNumberFrom("Brauschwierigkeit", text("Brauschwierigkeit")),
    },
  };
}

export function readKrankheit(page: GamePage): EntryOf<"krankheit"> {
  const { parents, text, textStarting, sections, singleNumberFrom } = page;
  return {
    table: "krankheit",
    values: {
      kategorie: parents[2] ?? null,
      stufe: singleNumberFrom("Stufe", text("Stufe")),
      ...columns(text, "Widerstand", "Verlauf", "Inkubationszeit", "Dauer", "Ursachen", "Behandlung", "Gegenmittel"),
      schaden: joined(text("Schaden"), sections("Gelungene Krankheitsprobe", "Misslungene Krankheitsprobe")),
      ...namenUndBeschreibung(page),
      anmerkung: joined(textStarting("Anmerkung"), besonderheiten(page)),
      ...abenteuerpunkte(textStarting("AP-Wert")),
    },
  };
}

export function readElixier(page: GamePage): EntryOf<"elixier"> {
  const { text, textStarting, singleNumberFrom } = page;
  return {
    table: "elixier",
    values: {
      wirkung: joined(text("Wirkung"), besonderheiten(page)),
      kosten: textStarting("Kaufpreis", "Einkaufspreis"),
      ...rezept(page),
      brauschwierigkeit: singleNumberFrom("Brauschwierigkeit", text("Brauschwierigkeit")),
      qualitaetsstufen: qualitaetsstufen(page),
    },
  };
}

export function readPflanze(page: GamePage): EntryOf<"pflanze"> {
  const { text, textStarting, sections, parse, singleNumberFrom } = page;
  const suche = textStarting("Suchschwierigkeit") ?? SUCHSCHWIERIGKEIT.exec(text("Verbreitung") ?? "")?.[1] ?? null;
  return {
    table: "pflanze",
    values: {
      pflanzentyp: list(text("Pflanzentyp")),
      ...namenUndBeschreibung(page),
      ...columns(text, "Verbreitung", "Preis", "Rezepte", "Haltbarkeit", "Anmerkung"),
      haeufigkeit: text("Verbreitung der Pflanze"),
      suchschwierigkeit: singleNumberFrom("Suchschwierigkeit", suche),
      bestimmungsschwierigkeit: singleNumberFrom("Bestimmungsschwierigkeit", text("Bestimmungsschwierigkeit")),
      anwendungen: parse("Anwendungen", (value) =>
        ANWENDUNGEN.test(firstLine(value)) ? firstLine(value).split("/").map(Number) : null,
      ),
      wirkung: joined(text("Wirkung"), sections("Verarbeitet")),
      alltagsarzneien: text("Alltagsarzneien und Volksbrauchtum"),
      wissen: textStarting("Was weiß") ?? sections("QS 1", "QS 2", "QS 3+"),
    },
  };
}
