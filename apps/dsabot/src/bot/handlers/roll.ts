import { diceRoll } from "@dsabot/rules";
import type { Answer, Request } from "../types.ts";

/** Null for text that is no calculation. */
export function roll(text: string, { author, context }: Request): Answer | null {
  const result = diceRoll(text, context.rng);
  if (!result) return null;
  if ("error" in result) return { send: [`${author.mention} ${result.error}`] };
  return { send: [author.mention + result.text], rolls: result.rolls };
}
