import type { schema } from "@dsabot/db";
import { readSonderfertigkeit, readVorteil } from "./entries/ability.ts";
import { readKreatur } from "./entries/creature.ts";
import type { Entry } from "./entries/entry.ts";
import { readAusruestung } from "./entries/equipment.ts";
import { readElixier, readGift, readKrankheit, readPflanze } from "./entries/herbarium.ts";
import { type GamePage, gamePage, type Unparsed } from "./entries/page.ts";
import { readWurftabelle } from "./entries/rolltable.ts";
import { readKampftechnik, readLiturgie, readTalent, readZauber } from "./entries/skill.ts";

export interface GameData {
  publikationen: Omit<typeof schema.publikation.$inferInsert, "url">[];
  entry: Entry | null;
  unparsed: Unparsed[];
}

const PUBLIKATIONEN = /^Publik\w*ion[()en]*(?::\)?|$)/m;
const PUBLIKATION = /^(.+?)(?: \((\d+)\. (?:überarb\. )?Aufl(?:age|\.)\))?,? Seiten? (.+)$/;

function publikationen({ grid, flatMarkdown, unparsed }: GamePage): GameData["publikationen"] {
  const result: GameData["publikationen"] = [];
  const text = grid.get("Publikation(en)") ?? flatMarkdown.replaceAll("**", "").split(PUBLIKATIONEN)[1];
  if (text === undefined) return result;
  for (const value of text.trim().split(/\s*\n\s*/)) {
    if (value.endsWith(":") || value.startsWith("Errata:")) break;
    const [, buch, auflage, seite] = PUBLIKATION.exec(value) ?? [];
    if (buch && seite) result.push({ buch, auflage: auflage ? Number(auflage) : null, seite });
    else unparsed.push({ field: "Publikation", value });
  }
  return result;
}

type Reader = (page: GamePage) => Entry | null;

const DYNAMIC_PAGES: Record<string, Reader> = {
  "/zauber.html": (page) => readZauber(page, "zauberspruch"),
  "/ritual.html": (page) => readZauber(page, "ritual"),
  "/liturgie.html": (page) => readLiturgie(page, "liturgie"),
  "/zeremonie.html": (page) => readLiturgie(page, "zeremonie"),
  "/talent.html": readTalent,
  "/kampftechnik.html": readKampftechnik,
};
const STATIC_PAGES: [path: RegExp, Reader][] = [
  [/^Gifte und Krankheiten > Gifte > [^>]+$/, readGift],
  [/^Gifte und Krankheiten > Krankheiten > [^>]+$/, readKrankheit],
  [/^Herbarium > Pflanzen$/, readPflanze],
  [/^Herbarium > Rezepte > Alchimistische Rezepte > Elixiere$/, readElixier],
  [/^Sonderfertigkeiten/, readSonderfertigkeit],
  [/^Vor- und Nachteile/, readVorteil],
  [/^Rüstkammer/, readAusruestung],
  [/^Bestiarium/, readKreatur],
];

function readEntry(page: GamePage): Entry | null {
  const path = page.parents.join(" > ");
  const reader =
    DYNAMIC_PAGES[new URL(page.url).pathname] ??
    (page.fields.size > 0 && STATIC_PAGES.find(([pattern]) => pattern.test(path))?.[1]);
  return (reader || readWurftabelle)(page);
}

export function readGameData(url: string, name: string, parents: string[], html: string): GameData {
  const page = gamePage(url, name, parents, html);
  return { entry: readEntry(page), publikationen: publikationen(page), unparsed: page.unparsed };
}
