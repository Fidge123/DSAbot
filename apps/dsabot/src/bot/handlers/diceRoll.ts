import { MAX_DICE, diceRoll as roll, TooManyDiceError } from "@dsabot/rules";
import type { Handler } from "../types.ts";
import { saveRolls } from "./statistics.ts";

export const diceRoll: Handler = async (request) => {
  const { author, content, context } = request;
  let result: ReturnType<typeof roll>;
  try {
    result = roll(content, context.rng);
  } catch (error) {
    if (error instanceof TooManyDiceError) return [`${author.mention} Ein Wurf hat höchstens ${MAX_DICE} Würfel.`];
    throw error;
  }
  if (!result) return null;
  await saveRolls(request, result.rolls);
  return [author.mention + result.text];
};
