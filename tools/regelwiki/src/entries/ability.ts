import type { schema } from "@dsabot/db";
import type { EntryOf } from "./entry.ts";
import { columns, type GamePage, joined, list, withHyphens } from "./page.ts";

const ABENTEUERPUNKTE = /[+-]?\d+(?= (?:Abenteuerpunk|AP\b)|$)/g;
const AP_ZEILE = /^\*\*([^*]*\bAP)\*\* ·/gm;
const ERWEITERT = ["Kampf", "Zauber", "Liturgie", "Talent"].map((art) => `Erweiterte ${art}sonderfertigkeiten`);
const LISTENZEICHEN = /^- |(?<!Aspekt|Elemente): | \| /gm;
const TYP = /^(?:\*\*(?:.* )?)?\((Basismanöver|Spezialmanöver|[Pp]assiv)\)/m;
const SONDERFERTIGKEIT_ART: Record<string, typeof schema.sonderfertigkeit.$inferInsert.art> = {
  "Profane Sonderfertigkeiten": "profan",
  "Magische Sonderfertigkeiten": "magisch",
  "Karmale Sonderfertigkeiten": "karmal",
  "Tierische Sonderfertigkeiten": "tierisch",
};

export function abenteuerpunkte(apWertText: string | null) {
  const ap = withHyphens(apWertText ?? "");
  const [wert = "", ...weitere] = new Set(ap.replace(/\([^)]*\)/g, "").match(ABENTEUERPUNKTE));
  return { apWert: wert && weitere.length === 0 && ap.startsWith(wert) ? Number(wert) : null, apWertText };
}

export function readSonderfertigkeit(page: GamePage): EntryOf<"sonderfertigkeit"> | null {
  const { name, parents, markdown, fields, text, textStarting, sections, singleNumberFrom } = page;
  const [, gruppe = "", kategorie = null] = parents;
  const art = SONDERFERTIGKEIT_ART[gruppe];
  const apZeilen = [...markdown.matchAll(AP_ZEILE)].map(([, ap]) => ap);
  const [apText, ...notes] = textStarting("AP-Wert")?.split("\n\n") ?? [];
  const apWertText = apText?.replaceAll("**", "") ?? apZeilen[0] ?? null;
  const [merkmal, ...merkmalNotes] = text("Merkmal")?.split("\n\n") ?? [];
  const voraussetzungen = textStarting("Voraussetzung");
  const isOverview = apZeilen.length > 1;
  if (!art || isOverview || !(voraussetzungen || apWertText || fields.has("AsP-Kosten"))) return null;
  return {
    table: "sonderfertigkeit",
    values: {
      art,
      kategorie,
      typ: TYP.exec(markdown)?.[1]?.replace("P", "p") ?? null,
      voraussetzungen,
      regel:
        textStarting("Regel") ??
        text("Wirkung") ??
        sections("Schutzkreis", "Bannkreis") ??
        joined(text(name), sections("Boni", "Tricks")),
      erweiterteSonderfertigkeiten: list(textStarting(...ERWEITERT)?.replace(LISTENZEICHEN, "\n")),
      kampftechniken: list(textStarting("Kampftechnik")),
      ...columns(text, "Erschwernis", "Aspekt"),
      traditionsgegenstand: text("Traditionsartefakt") ?? text("Zeremonialgegenstand"),
      aspKostenText: text("AsP-Kosten"),
      merkmal: list(merkmal),
      volumen: singleNumberFrom("Volumen", text("Volumen")),
      volumenText: text("Volumen"),
      ...abenteuerpunkte(apWertText),
      anmerkung: joined(text("Anmerkung"), ...notes, ...merkmalNotes),
    },
  };
}

export function readVorteil({ parents, text, textStarting }: GamePage): EntryOf<"vorteil"> | null {
  const apWertText = textStarting("AP-Wert");
  if (!apWertText) return null;
  return {
    table: "vorteil",
    values: {
      art: parents.slice(1).join().includes("Nachteil") ? "nachteil" : "vorteil",
      tier: parents[1] === "Tiervor- und -nachteile",
      voraussetzungen: textStarting("Voraussetzung"),
      ...columns(text, "Regel", "Anmerkung"),
      ...abenteuerpunkte(apWertText),
    },
  };
}
