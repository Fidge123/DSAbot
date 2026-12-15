import { hitZoneLines, parseHitZone } from "@dsabot/rules";
import type { Handler } from "../types.ts";
import { saveRolls } from "./statistics.ts";

export const hitZone: Handler = async (request) => {
  const parsed = parseHitZone(request.content);
  if (!parsed) return null;
  const die = request.context.rng.int(1, 20);
  const lines = hitZoneLines(parsed.size, parsed.category, die);
  await saveRolls(request, [{ rollType: "HitZone", rolls: [die], sides: 20 }]);
  return [`${request.author.mention} - Ergebnis: ${die}\n${lines.join("\n")}`];
};
