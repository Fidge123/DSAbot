import { CalcError, calc, ParseError, toInteger } from "./math.ts";
import type { RollRecord } from "./records.ts";
import type { Rng } from "./rng.ts";
import { trim } from "./strings.ts";

const CALCULATION = /^[0-9+\-*/()dw ]+/iu;
const MAX_LENGTH = 100;

type DiceRollResult = { text: string; rolls: RollRecord[] } | { error: string };

/** Null for a message that is no calculation. */
export function diceRoll(message: string, rng: Rng): DiceRollResult | null {
  const input = CALCULATION.exec(message)?.[0];
  if (!input || message.includes("\n")) return null;
  if (input.length > MAX_LENGTH) return { error: `Eine Rechnung hat höchstens ${MAX_LENGTH} Zeichen.` };
  try {
    const { value, rolls, end } = calc(input, rng);
    const result = toInteger(value);
    if (!Number.isSafeInteger(result)) return { error: "Das Ergebnis ist zu groß." };
    const results = rolls.map(({ sides, rolls }) => `${rolls.length}d${sides}: [${rolls.join(" + ")}]`).join(" ");
    return { text: ` ${trim(message.slice(end))}\n${results}\nErgebnis: **${result}**`, rolls };
  } catch (error) {
    if (error instanceof ParseError) return null;
    if (error instanceof CalcError) return { error: error.message };
    throw error;
  }
}
