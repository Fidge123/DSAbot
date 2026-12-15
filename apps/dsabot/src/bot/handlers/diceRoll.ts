import { diceRoll as roll } from "@dsabot/rules";
import type { Handler } from "../types.ts";
import { saveRolls } from "./statistics.ts";

export const diceRoll: Handler = async (request) => {
  const result = roll(request.content, request.context.rng);
  if (!result) return null;
  await saveRolls(
    request,
    result.rolls.map(([sides, rolls]) => ({ rollType: "DiceRoll", rolls, sides })),
  );
  return [request.author.mention + result.text];
};
