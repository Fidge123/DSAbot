import type { schema } from "@dsabot/db";
import { readSonderfertigkeit, readVorteil } from "./entries/ability.ts";
import { readKreatur } from "./entries/creature.ts";
import type { Entry } from "./entries/entry.ts";
import { readAusruestung } from "./entries/equipment.ts";
import { readElixier, readGift, readKrankheit, readPflanze } from "./entries/herbarium.ts";
import { type GamePage, gamePage, type Unparsed } from "./entries/page.ts";
import { readWurftabelle } from "./entries/rolltable.ts";
import { readKampftechnik, readLiturgie, readTalent, readZauber } from "./entries/skill.ts";
import { readText } from "./parse.ts";

export interface GameData {
  publikationen: Omit<typeof schema.publikation.$inferInsert, "url">[];
  entry: Entry | null;
  unparsed: Unparsed[];
}

const PUBLIKATIONEN = /Publikation[()en]*:\)?/;
const PUBLIKATIONEN_OHNE_DOPPELPUNKT = /Publikation[()en]*\n/;
const PUBLIKATION = /^(.+?)(?: \((\d+)\. (?:überarb\. )?Aufl(?:age|\.)\))?,? Seiten? (.+)$/;

function publikationen(text: string | undefined, unparsed: Unparsed[]): GameData["publikationen"] {
  const result: GameData["publikationen"] = [];
  if (text === undefined) return result;
  for (const line of text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "")) {
    if (line.endsWith(":")) break;
    const [, buch, auflage, seite] = PUBLIKATION.exec(line) ?? [];
    if (buch && seite) result.push({ buch, auflage: auflage ? Number(auflage) : null, seite });
    else unparsed.push({ field: "Publikation", value: line });
  }
  if (result.length === 0 && !unparsed.some(({ field }) => field === "Publikation")) {
    unparsed.push({ field: "Publikation", value: text.trim() });
  }
  return result;
}

function readEntry(page: GamePage): Entry | null {
  switch (new URL(page.url).pathname) {
    case "/zauber.html":
      return readZauber(page, "zauberspruch");
    case "/ritual.html":
      return readZauber(page, "ritual");
    case "/liturgie.html":
      return readLiturgie(page, "liturgie");
    case "/zeremonie.html":
      return readLiturgie(page, "zeremonie");
    case "/talent.html":
      return readTalent(page);
    case "/kampftechnik.html":
      return readKampftechnik(page);
  }
  switch (page.fields.size > 0 && page.parents.slice(0, 2).join(" > ")) {
    case "Gifte und Krankheiten > Gifte":
      return page.parents.length === 3 ? readGift(page) : null;
    case "Gifte und Krankheiten > Krankheiten":
      return page.parents.length === 3 ? readKrankheit(page) : null;
    case "Herbarium > Pflanzen":
      return page.parents.length === 2 ? readPflanze(page) : null;
    case "Herbarium > Rezepte":
      return page.parents.slice(2).join(" > ") === "Alchimistische Rezepte > Elixiere" ? readElixier(page) : null;
  }
  switch (page.parents[0]) {
    case "Sonderfertigkeiten":
      return readSonderfertigkeit(page);
    case "Vor- und Nachteile":
      return readVorteil(page);
    case "Rüstkammer":
      return readAusruestung(page);
    case "Bestiarium":
      return readKreatur(page);
  }
  return readWurftabelle(page);
}

export function readGameData(url: string, name: string, parents: string[], html: string): GameData {
  const page = gamePage(url, name, parents, html);
  const text = readText(html).replaceAll("**", "");
  return {
    entry: readEntry(page),
    publikationen: publikationen(
      page.grid.get("Publikation(en)") ?? text.split(PUBLIKATIONEN)[1] ?? text.split(PUBLIKATIONEN_OHNE_DOPPELPUNKT)[1],
      page.unparsed,
    ),
    unparsed: page.unparsed,
  };
}
