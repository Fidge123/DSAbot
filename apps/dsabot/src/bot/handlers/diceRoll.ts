import { diceRoll as roll } from "@dsabot/rules";
import type { Handler } from "../types.ts";
import { saveRolls } from "./statistics.ts";

export const diceRoll: Handler = async (request) => {
  const { author, content, context } = request;
  const result = roll(content, context.rng);
  if (!result) return null;
  if ("error" in result) return [`${author.mention} ${result.error}`];
  await saveRolls(request, result.rolls);
  return [author.mention + result.text];
};
