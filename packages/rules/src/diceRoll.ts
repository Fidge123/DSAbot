import { CalcError, calc } from "./math.ts";
import type { RollRecord } from "./records.ts";
import type { Rng } from "./rng.ts";

const CALCULATION = /^[0-9+\-*/()dw ]+/iu;
const MAX_LENGTH = 100;

type DiceRollResult = { text: string; rolls: RollRecord[] } | { error: string };

/** Null for a message that is no calculation. */
export function diceRoll(message: string, rng: Rng): DiceRollResult | null {
  const input = CALCULATION.exec(message)?.[0];
  if (!input || message.includes("\n")) return null;
  if (input.length > MAX_LENGTH) return { error: `Eine Rechnung hat höchstens ${MAX_LENGTH} Zeichen.` };
  try {
    const calculation = calc(input, rng);
    if (!calculation) return null;
    const { value, rolls, end } = calculation;
    const result = Math.trunc(value);
    if (!Number.isSafeInteger(result)) return { error: "Das Ergebnis ist zu groß." };
    const results = rolls.map(({ sides, rolls }) => `${rolls.length}d${sides}: [${rolls.join(" + ")}]`).join(" ");
    return { text: ` ${message.slice(end).trim()}\n${results}\nErgebnis: **${result}**`, rolls };
  } catch (error) {
    if (error instanceof CalcError) return { error: error.message };
    throw error;
  }
}
