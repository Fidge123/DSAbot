import { type Category, hitZoneLines, type Size } from "@dsabot/rules";
import type { Answer, Request } from "../types.ts";

export function hitZone(size: Size, category: Category, { author, context }: Request): Answer {
  const die = context.rng.int(1, 20);
  const lines = hitZoneLines(size, category, die);
  if (lines.length === 0) return { send: [`${author.mention} Für riesige Humanoide gibt es keine Trefferzonen.`] };
  return {
    send: [`${author.mention} - Ergebnis: ${die}\n${lines.join("\n")}`],
    rolls: [{ rollType: "HitZone", rolls: [die], sides: 20 }],
  };
}
