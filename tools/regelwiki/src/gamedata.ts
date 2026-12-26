import type { schema } from "@dsabot/db";
import { readSonderfertigkeit, readVorteil } from "./entries/ability.ts";
import { readKreatur } from "./entries/creature.ts";
import type { Entry } from "./entries/entry.ts";
import { readArtefakt, readRuestkammer } from "./entries/equipment.ts";
import {
  readElixier,
  readGift,
  readKrankheit,
  readPflanze,
  readPflanzenzubereitung,
  readRauschmittel,
} from "./entries/herbarium.ts";
import { type GamePage, gamePage, toNumber, type Unparsed } from "./entries/page.ts";
import { readWurftabelle } from "./entries/rolltable.ts";
import { readKampftechnik, readLiturgie, readTalent, readZauber } from "./entries/skill.ts";

export interface GameData {
  publikationen: Omit<typeof schema.publikation.$inferInsert, "url">[];
  entry: Entry | null;
  unparsed: Unparsed[];
}

const PUBLIKATIONEN = /^Publik\w*ion[()en]*(?::\)?|$)/m;
const PUBLIKATION = /^(.+?),? (?:(?:PDF-)?(?:Seiten?|S\.),? ?|(?=(?:hinterer |vorne )?Umschlag))(.+)$/;
const AUFLAGE = /(?:, | \()(?:\d{4}, )?(\d+)[.,]? ?(?:über\S* )?(?:Aufl|Edition)[^\s,)]*\)?$/;

function publikationen({ flatMarkdown, unparsed }: GamePage): GameData["publikationen"] {
  const result: GameData["publikationen"] = [];
  const text = flatMarkdown.replaceAll("**", "").split(PUBLIKATIONEN)[1];
  if (text === undefined) return result;
  for (const value of text.trim().split(/\s*[\n·]\s*/)) {
    if (value.endsWith(":") || /^(?:➤|Errata(?: \(.*\))?:)/.test(value)) break;
    const [, quelle, seite] = PUBLIKATION.exec(value) ?? [];
    const [buch, auflage] = quelle?.split(AUFLAGE) ?? [];
    if (buch && seite) result.push({ buch, auflage: toNumber(auflage), seite });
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
  "/segen.html": (page) => readLiturgie(page, "segen"),
  "/talent.html": readTalent,
  "/kampftechnik.html": readKampftechnik,
};
const PAGES_BY_PATH: [path: RegExp, Reader][] = [
  [/^Magie > (?:Zaubertricks|Magische Handlungen) > /, (page) => readZauber(page, page.parents.at(-1)?.toLowerCase() ?? "")],
  [/^Götterwirken > Talismane > /, readArtefakt],
  [/^Gifte und Krankheiten > Gifte > [^>]+$/, readGift],
  [/^Gifte und Krankheiten > Krankheiten > [^>]+$/, readKrankheit],
  [/^Herbarium > Pflanzen$/, readPflanze],
  [/^Herbarium > Rezepte > Alchimistische Rezepte > Elixiere$/, readElixier],
  [/^Herbarium > Rezepte > .* > (?:Alchimistische|Pflanzliche) Rauschmittel$/, readRauschmittel],
  [/^Herbarium > Rezepte > (?:.* > Pflanzliche Hilfsmittel|Alternative Wirkungen.*)$/, readPflanzenzubereitung],
  [/^Sonderfertigkeiten/, readSonderfertigkeit],
  [/^Vor- und Nachteile/, readVorteil],
  [/^Rüstkammer/, readRuestkammer],
  [/^Bestiarium/, readKreatur],
];

function readEntry(page: GamePage): Entry | null {
  const path = page.parents.join(" > ");
  const reader =
    DYNAMIC_PAGES[new URL(page.url).pathname] ??
    (page.fields.size > 0 && PAGES_BY_PATH.find(([pattern]) => pattern.test(path))?.[1]);
  return (reader || readWurftabelle)(page);
}

export function readGameData(url: string, name: string, parents: string[], html: string): GameData {
  const page = gamePage(url, name, parents, html);
  return { entry: readEntry(page), publikationen: publikationen(page), unparsed: page.unparsed };
}
