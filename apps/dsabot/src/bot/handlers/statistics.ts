import { statisticsToStr } from "@dsabot/rules";
import type { Handler, Request } from "../types.ts";

const STATS = /^(stats)(?=\n?$)/iu;

export interface Rolls {
  rollType: string;
  rolls: number[];
  sides: number;
}

export async function saveRolls({ author, server, context }: Request, records: Rolls[]): Promise<void> {
  for (const { rollType, rolls, sides } of records) {
    await context.store.saveStatistic({ user: author.tag, rollType, rolls, sides, server, createdAt: context.now() });
  }
}

export const stats: Handler = async ({ author, content, server, context }) => {
  if (!STATS.test(content)) return null;
  const table = statisticsToStr(await context.store.statistics(server));
  return [author.mention + (table === null ? " Keine Würfelergebnisse gespeichert." : `\n\`\`\`${table}\`\`\``)];
};
