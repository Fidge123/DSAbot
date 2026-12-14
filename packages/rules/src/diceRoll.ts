// Free dice rolls such as `3d6+2 Axt`, ported from bot/dice_roll.py.

import { calc, isCalcError, type Rolls } from "./math.ts";
import { int, strip } from "./py.ts";
import type { Rng } from "./rng.ts";

const DICE_ROLL = /^!? ?(?<calc>[0-9+\-*/()dw ]+) ?(?<comment>[^\n]*?)(?=\n?$)/iu;

/** The text after the mention and the dice to record, or null when the message is no valid roll. */
export function diceRoll(message: string, rng: Rng): { text: string; rolls: Rolls } | null {
  const match = DICE_ROLL.exec(message);
  if (!match) return null;
  try {
    const { value, rolls } = calc(match.groups?.calc || "0", rng);
    const results = rolls.map(([sides, results]) => `${results.length}d${sides}: [${results.join(" + ")}]`).join(" ");
    const text = ` ${strip(match.groups?.comment ?? "")}\n${results}\nErgebnis: **${int(value)}**`;
    return { text, rolls };
  } catch (error) {
    if (isCalcError(error)) return null;
    throw error;
  }
}
