import { diceRoll as roll } from "@dsabot/rules";
import type { Handler } from "../types.ts";

export const diceRoll: Handler = async ({ author, content, context }) => {
  const result = roll(content, context.rng);
  if (!result) return null;
  if ("error" in result) return { send: [`${author.mention} ${result.error}`] };
  return { send: [author.mention + result.text], rolls: result.rolls };
};
