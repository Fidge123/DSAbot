import type { schema } from "@dsabot/db";
import { readBlocks } from "../parse.ts";
import type { EntryOf } from "./entry.ts";
import { type GamePage, joined, list } from "./page.ts";

const ABENTEUERPUNKTE = /[+-]?\d+(?= (?:Abenteuerpunk|AP\b)|$)/g;
const AP_ZEILE = /^\*\*([^*]*\bAP)\*\* ·/gm;
const ERWEITERT = ["Kampf", "Zauber", "Liturgie", "Talent"].map((art) => `Erweiterte ${art}sonderfertigkeiten`);
const LISTENZEICHEN = /^- |(?<!Aspekt|Elemente): | \| /gm;
const TYP = /^\((Basismanöver|Spezialmanöver|passiv)\)/m;
const SONDERFERTIGKEIT_ART: Record<string, typeof schema.sonderfertigkeit.$inferInsert.art> = {
  "Profane Sonderfertigkeiten": "profan",
  "Magische Sonderfertigkeiten": "magisch",
  "Karmale Sonderfertigkeiten": "karmal",
  "Tierische Sonderfertigkeiten": "tierisch",
};

function abenteuerpunkte(apWertText: string | null) {
  const ap = (apWertText ?? "").replace(/[–−]/g, "-");
  const [wert = "", ...weitere] = new Set(ap.replace(/\([^)]*\)/g, "").match(ABENTEUERPUNKTE));
  return { apWert: wert && weitere.length === 0 && ap.startsWith(wert) ? Number(wert) : null, apWertText };
}

export function readSonderfertigkeit(page: GamePage): EntryOf<"sonderfertigkeit"> | null {
  const { url, name, parents, html, fields, text, findLabel, sections, singleNumberFrom } = page;
  const [, gruppe = "", kategorie = null] = parents;
  const art = SONDERFERTIGKEIT_ART[gruppe];
  const markdown = readBlocks(html);
  const apZeilen = [...markdown.matchAll(AP_ZEILE)].map(([, ap]) => ap);
  const [apText, ...notes] = text(findLabel("AP-Wert"))?.split("\n\n") ?? [];
  const apWertText = apText?.replaceAll("**", "") ?? apZeilen[0] ?? null;
  const voraussetzungen = text(findLabel("Voraussetzung"));
  const isOverview = apZeilen.length > 1;
  if (!art || isOverview || !(voraussetzungen || apWertText || fields.has("AsP-Kosten"))) return null;
  return {
    table: "sonderfertigkeit",
    values: {
      url,
      name,
      art,
      kategorie,
      typ: TYP.exec(markdown)?.[1] ?? null,
      voraussetzungen,
      regel: text(findLabel("Regel")) ?? text("Wirkung") ?? sections("Schutzkreis", "Bannkreis") ?? text(name),
      erweiterteSonderfertigkeiten: list(fields.get(findLabel(...ERWEITERT))?.replace(LISTENZEICHEN, "\n")),
      kampftechniken: list(fields.get(findLabel("Kampftechnik"))),
      erschwernis: text("Erschwernis"),
      aspKosten: text("AsP-Kosten"),
      merkmal: text("Merkmal"),
      volumen: singleNumberFrom("Volumen", fields.get("Volumen") ?? ""),
      volumenText: text("Volumen"),
      aspekt: text("Aspekt"),
      ...abenteuerpunkte(apWertText),
      anmerkung: joined(text("Anmerkung"), ...notes),
    },
  };
}

export function readVorteil({ url, name, parents, text, findLabel }: GamePage): EntryOf<"vorteil"> | null {
  const apWertText = text(findLabel("AP-Wert"));
  if (!apWertText) return null;
  return {
    table: "vorteil",
    values: {
      url,
      name,
      art: parents.slice(1).join().includes("Nachteil") ? "nachteil" : "vorteil",
      tier: parents[1] === "Tiervor- und -nachteile",
      voraussetzungen: text(findLabel("Voraussetzung")),
      regel: text("Regel"),
      ...abenteuerpunkte(apWertText),
      anmerkung: text("Anmerkung"),
    },
  };
}
