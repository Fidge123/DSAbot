import type { RollTableRow } from "@dsabot/db";
import type { CombatResult, CombatTable, Rng, RollRecord } from "@dsabot/rules";
import type { Request } from "../types.ts";

const WIKI = "https://dsa.ulisses-regelwiki.de";
const PAGES: Record<CombatTable, string> = {
  attack: `${WIKI}/opt_Kritische_Erfolge_beim_Angriff.html`,
  meleeDefense: `${WIKI}/opt_Kritische_Erfolge_bei_Verteidigung_im_Nahkampf.html`,
  rangedDefense: `${WIKI}/opt_Kritischer_Erfolg_bei_Verteidigung_im_Fernkampf.html`,
  meleeAttack: `${WIKI}/Opt_Nahkampf-Patzertabelle.html`,
  rangedAttack: `${WIKI}/Opt_Fernkampf-Patzertabelle.html`,
  defense: `${WIKI}/Opt_Verteidigung-Patzertabelle-oSchild.html`,
  shieldDefense: `${WIKI}/Opt_Verteidigung-Patzertabelle-Schild.html`,
};

const ROLL_AGAIN = /^noch ?mal würfeln/i;

interface Effect {
  text: string;
  rolls: RollRecord[];
}

const rowFor = (rows: RollTableRow[], die: number) => rows.find(({ von, bis }) => von <= die && die <= bis);

/** Rolls 2W6 and, if the result has its own table, 1W20 on that; null without a table. */
export function rollOnTable(rows: RollTableRow[], rng: Rng): Effect | null {
  const tables = Map.groupBy(rows, ({ kategorie }) => kategorie);
  const main = tables.get(null) ?? [];
  tables.delete(null);
  const details = [...tables.values()];
  const dice = [rng.int(1, 6), rng.int(1, 6)];
  const total = dice.reduce((sum, die) => sum + die, 0);
  const result = rowFor(main, total);
  if (!result) return null;
  const rolls: RollRecord[] = [{ rollType: "CombatTable", rolls: dice, sides: 6 }];
  const lines = [`Optional 2W6: [${dice.join(" + ")}] = **${[total, result.name].filter(Boolean).join(" ")}**`];
  // Found by position, because the wiki names some results differently above their own table.
  const detail = (details[main.indexOf(result)] ?? []).filter(({ text }) => !ROLL_AGAIN.test(text));
  if (detail.length === 0) return { text: [...lines, result.text].join("\n"), rolls };
  const d20s: number[] = [];
  let row: RollTableRow | undefined;
  while (!row) {
    const die = rng.int(1, 20);
    d20s.push(die);
    row = rowFor(detail, die);
  }
  rolls.push({ rollType: "CombatTable", rolls: d20s, sides: 20 });
  lines.push(`1W20: ${d20s.map((die) => `[${die}]`).join(", nochmal ")}`, row.text);
  return { text: lines.join("\n"), rolls };
}

export async function combatEffect({ effect, table }: CombatResult, { context }: Request): Promise<Effect> {
  const optional = table && rollOnTable(await context.wiki.rollTable(PAGES[table]), context.rng);
  return optional ? { text: `${effect}\n${optional.text}`, rolls: optional.rolls } : { text: effect, rolls: [] };
}
