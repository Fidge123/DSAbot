import type { schema } from "@dsabot/db";
import { readBlocks } from "../parse.ts";
import type { EntryOf } from "./entry.ts";
import { type GamePage, list, toNumber } from "./page.ts";

const ABENTEUERPUNKTE = /^([+-]?\d+)(?: (?:Abenteuerpunk|AP\b)|$)/;
const AP_ZEILE = /^\*\*([^*]*\bAP)\*\* ·/gm;
const SONDERFERTIGKEIT_ART: Record<string, typeof schema.sonderfertigkeit.$inferInsert.art> = {
  "Profane Sonderfertigkeiten": "profan",
  "Magische Sonderfertigkeiten": "magisch",
  "Karmale Sonderfertigkeiten": "karmal",
  "Tierische Sonderfertigkeiten": "tierisch",
};

function abenteuerpunkte(apWertText: string | null) {
  const [ap = ""] = (apWertText ?? "").replace(/[–−]/g, "-").split("\n\n");
  const [wert, ...weitere] = new Set(ap.replace(/\([^)]*\)/g, "").match(/[+-]?\d+(?= (?:Abenteuerpunk|AP\b)|$)/g));
  return {
    apWert: weitere.length === 0 && ABENTEUERPUNKTE.test(ap) ? toNumber(wert) : null,
    apWertText,
  };
}

export function readSonderfertigkeit(page: GamePage): EntryOf<"sonderfertigkeit"> | null {
  const { url, name, parents, html, fields, text, findLabel, sections, parseSingleNumber } = page;
  const [, gruppe = "", kategorie = null] = parents;
  const art = SONDERFERTIGKEIT_ART[gruppe];
  const apZeilen = [...readBlocks(html).matchAll(AP_ZEILE)].map(([, ap]) => ap);
  const apWertText = text(findLabel("AP-Wert"))?.replace(/^\*\*(.+?)\*\*/, "$1") ?? apZeilen[0] ?? null;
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
      voraussetzungen,
      regel: text(findLabel("Regel")) ?? text("Wirkung") ?? sections("Schutzkreis", "Bannkreis") ?? text(name),
      kampftechniken: list(fields.get(findLabel("Kampftechnik"))),
      erschwernis: text("Erschwernis"),
      aspKosten: text("AsP-Kosten"),
      merkmal: text("Merkmal"),
      volumen: parseSingleNumber("Volumen", fields.get("Volumen") ?? ""),
      aspekt: text("Aspekt"),
      ...abenteuerpunkte(apWertText),
      anmerkung: text("Anmerkung"),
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
      art: parents.slice(1).some((parent) => parent.startsWith("Nachteil")) ? "nachteil" : "vorteil",
      tier: parents[1] === "Tiervor- und -nachteile",
      voraussetzungen: text(findLabel("Voraussetzung")),
      regel: text("Regel"),
      ...abenteuerpunkte(apWertText),
      anmerkung: text("Anmerkung"),
    },
  };
}
