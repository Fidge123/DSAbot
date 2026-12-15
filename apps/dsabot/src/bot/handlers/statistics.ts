import { formatStatistics, type RollRecord } from "@dsabot/rules";
import { codeBlocks } from "../messages.ts";
import type { Handler, Request } from "../types.ts";

const STATS = /^(stats)(?=\n?$)/iu;

export async function saveRolls({ author, server, context }: Request, records: RollRecord[]): Promise<void> {
  for (const { rollType, rolls, sides } of records) {
    await context.store.saveStatistic({ user: author.tag, rollType, rolls, sides, server, createdAt: context.now() });
  }
}

export const stats: Handler = async ({ author, content, server, context }) => {
  if (!STATS.test(content)) return null;
  const table = formatStatistics(await context.store.statistics(server));
  return table === null ? [`${author.mention} Keine Würfelergebnisse gespeichert.`] : codeBlocks(author.mention, table);
};
