import { CalcError, TooManyDiceError } from "./errors.ts";
import { calc, toInteger } from "./math.ts";
import type { RollRecord } from "./records.ts";
import type { Rng } from "./rng.ts";
import { trim } from "./strings.ts";

const DICE_ROLL = /^!? ?(?=(?<calc>[0-9+\-*/()dw ]+))\k<calc>(?<comment>[^\n]*)\n?$/iu;
const MAX_LENGTH = 100;

/** Throws a TooManyDiceError for a roll of more than MAX_DICE dice. */
export function diceRoll(message: string, rng: Rng): { text: string; rolls: RollRecord[] } | null {
  const match = DICE_ROLL.exec(message);
  const input = match?.groups?.calc || "0";
  if (!match || input.length > MAX_LENGTH) return null;
  try {
    const { value, rolls } = calc(input, rng);
    const results = rolls.map(({ sides, rolls }) => `${rolls.length}d${sides}: [${rolls.join(" + ")}]`).join(" ");
    const text = ` ${trim(match.groups?.comment ?? "")}\n${results}\nErgebnis: **${toInteger(value)}**`;
    return { text, rolls };
  } catch (error) {
    if (error instanceof CalcError && !(error instanceof TooManyDiceError)) return null;
    throw error;
  }
}
