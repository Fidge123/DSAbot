import { hitZoneLines, parseHitZone } from "@dsabot/rules";
import type { Handler } from "../types.ts";

export const hitZone: Handler = async ({ author, content, context }) => {
  const parsed = parseHitZone(content);
  if (!parsed) return null;
  const die = context.rng.int(1, 20);
  const lines = hitZoneLines(parsed.size, parsed.category, die);
  if (lines.length === 0) return { send: [`${author.mention} Dafür gibt es keine Trefferzonen.`] };
  return {
    send: [`${author.mention} - Ergebnis: ${die}\n${lines.join("\n")}`],
    rolls: [{ rollType: "HitZone", rolls: [die], sides: 20 }],
  };
};
