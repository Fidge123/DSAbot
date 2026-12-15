import { calc, isCalcError, type Rolls, toInteger } from "./math.ts";
import type { Rng } from "./rng.ts";
import { trim } from "./strings.ts";

const DICE_ROLL = /^!? ?(?=(?<calc>[0-9+\-*/()dw ]+))\k<calc>(?<comment>[^\n]*)\n?$/iu;

export function diceRoll(message: string, rng: Rng): { text: string; rolls: Rolls } | null {
  const match = DICE_ROLL.exec(message);
  if (!match) return null;
  try {
    const { value, rolls } = calc(match.groups?.calc || "0", rng);
    const results = rolls.map(([sides, results]) => `${results.length}d${sides}: [${results.join(" + ")}]`).join(" ");
    const text = ` ${trim(match.groups?.comment ?? "")}\n${results}\nErgebnis: **${toInteger(value)}**`;
    return { text, rolls };
  } catch (error) {
    if (isCalcError(error)) return null;
    throw error;
  }
}
