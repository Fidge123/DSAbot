import { diceRoll } from "@dsabot/rules";
import type { Answer, Request } from "../types.ts";

export function roll(text: string, { author, context }: Request): Answer {
  const result = diceRoll(text, context.rng);
  if (!result) return { send: [] };
  if ("error" in result) return { send: [`${author.mention} ${result.error}`] };
  return { send: [author.mention + result.text], rolls: result.rolls };
}
