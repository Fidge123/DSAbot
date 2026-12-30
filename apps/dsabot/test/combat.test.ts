import type { RollTableRow } from "@dsabot/db";
import { expect, test } from "vitest";
import { fromOptions } from "../src/bot/fromOptions.ts";
import { NO_WIKI, origin, testDispatcher } from "./dispatcher.ts";

const row = (kategorie: string | null, von: number, bis: number, name: string | null, text: string): RollTableRow => ({
  kategorie,
  von,
  bis,
  name,
  text,
});

const TABLE = [
  row(null, 2, 2, "Funken verloren", "Die Funken erlöschen."),
  row(null, 3, 3, "Funkenregen", "Es regnet Funken."),
  row(null, 4, 4, "Funkenflug", "Funken fliegen."),
  row("Alle Funken verloren", 1, 20, null, "Die Funken sind weg."),
  row("Funkenregen", 1, 18, null, "Es regnet viele Funken."),
  row("Funkenregen", 19, 20, null, "noch mal würfeln."),
];

type RollOptions = { rows?: RollTableRow[]; schild?: boolean; fernkampf?: boolean };

async function roll(name: string, dice: number[], { rows = [], ...options }: RollOptions = {}) {
  const urls: string[] = [];
  const rollTable = async (url: string) => {
    urls.push(url);
    return rows;
  };
  const dispatcher = await testDispatcher({ wiki: { ...NO_WIKI, rollTable }, rng: { int: () => dice.shift() ?? 10 } });
  const answer = await dispatcher.run(fromOptions({ name, options: { wert: 12, ...options } }), origin);
  return { effect: answer.send[0]?.split("\n```\n")[1], rolls: answer.rolls, urls };
}

test.each([
  ["at", {}, [1, 5], "Verteidigung des Gegners halbiert, TP verdoppelt"],
  ["fk", {}, [1, 15], "Verteidigung des Gegners halbiert"],
  ["pa", {}, [1, 5], "Sofortiger Passierschlag gegen den Gegner"],
  ["aw", { fernkampf: true }, [1, 5], "Nächste Verteidigung in dieser KR ohne den Abzug von -3"],
  ["pa", {}, [1, 15], undefined],
  ["aw", {}, [20, 15], "1W6+2 SP"],
  ["at", {}, [20, 5], undefined],
  ["at", {}, [10], undefined],
  ["eigenschaft", {}, [1, 5], undefined],
])("/%s %o with %o has its basic effect", async (name, options, dice, effect) => {
  expect((await roll(name, dice, options)).effect).toBe(effect);
});

test("a result is rolled on its own table until it is final", async () => {
  const { effect, rolls } = await roll("at", [1, 5, 1, 2, 19, 7], { rows: TABLE });
  expect(effect).toBe(
    "Verteidigung des Gegners halbiert, TP verdoppelt\nOptional 2W6: [1 + 2] = **3 Funkenregen**\n1W20: [19], nochmal [7]\nEs regnet viele Funken.",
  );
  expect(rolls?.slice(1)).toEqual([
    { rollType: "CombatTable", rolls: [1, 2], sides: 6 },
    { rollType: "CombatTable", rolls: [19, 7], sides: 20 },
  ]);
});

test("a result without its own table shows its text", async () => {
  expect((await roll("at", [20, 15, 2, 2], { rows: TABLE })).effect).toBe(
    "1W6+2 SP\nOptional 2W6: [2 + 2] = **4 Funkenflug**\nFunken fliegen.",
  );
});

test("the 1W20 tables are not used without the 2W6 table", async () => {
  const rows = TABLE.filter(({ kategorie }) => kategorie !== null);
  expect((await roll("at", [20, 15, 1, 2], { rows })).effect).toBe("1W6+2 SP");
});

test.each([
  ["at", {}, "opt_Kritische_Erfolge_beim_Angriff", "Opt_Nahkampf-Patzertabelle"],
  ["fk", {}, "opt_Kritische_Erfolge_beim_Angriff", "Opt_Fernkampf-Patzertabelle"],
  ["pa", { schild: true }, "opt_Kritische_Erfolge_bei_Verteidigung_im_Nahkampf", "Opt_Verteidigung-Patzertabelle-Schild"],
  ["aw", { fernkampf: true }, "opt_Kritischer_Erfolg_bei_Verteidigung_im_Fernkampf", "Opt_Verteidigung-Patzertabelle-oSchild"],
])("/%s %o uses its tables", async (name, options, ...pages) => {
  const critical = await roll(name, [1, 5, 2, 2], { rows: TABLE, ...options });
  const botch = await roll(name, [20, 15, 2, 2], { rows: TABLE, ...options });
  expect([...critical.urls, ...botch.urls]).toEqual(pages.map((page) => `https://dsa.ulisses-regelwiki.de/${page}.html`));
});
