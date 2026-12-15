import { CalcError, ParseError } from "./errors.ts";
import { calc, toInteger } from "./math.ts";
import type { RollRecord } from "./records.ts";
import type { Rng } from "./rng.ts";
import { trim } from "./strings.ts";

const DICE_ROLL = /^!? ?(?=(?<calc>[0-9+\-*/()dw ]+))\k<calc>(?<comment>[^\n]*)\n?$/iu;
const MAX_LENGTH = 100;

export type DiceRollResult = { text: string; rolls: RollRecord[] } | { error: string };

/** Null for a message that is no calculation. */
export function diceRoll(message: string, rng: Rng): DiceRollResult | null {
  const match = DICE_ROLL.exec(message);
  if (!match) return null;
  const input = match.groups?.calc || "0";
  if (input.length > MAX_LENGTH) return { error: `Eine Rechnung hat höchstens ${MAX_LENGTH} Zeichen.` };
  try {
    const { value, rolls } = calc(input, rng);
    const result = toInteger(value);
    if (!Number.isSafeInteger(result)) return { error: "Das Ergebnis ist zu groß." };
    const results = rolls.map(({ sides, rolls }) => `${rolls.length}d${sides}: [${rolls.join(" + ")}]`).join(" ");
    return { text: ` ${trim(match.groups?.comment ?? "")}\n${results}\nErgebnis: **${result}**`, rolls };
  } catch (error) {
    if (error instanceof ParseError) return null;
    if (error instanceof CalcError) return { error: error.message };
    throw error;
  }
}
