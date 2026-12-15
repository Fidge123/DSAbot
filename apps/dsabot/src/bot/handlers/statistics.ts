import { formatStatistics } from "../format.ts";
import type { Handler } from "../types.ts";

const STATS = /^(stats)(?=\n?$)/iu;

export const stats: Handler = async ({ author, content, server, context }) => {
  if (!STATS.test(content)) return null;
  const table = formatStatistics(await context.store.statistics(server));
  return {
    send: [
      table === null ? `${author.mention} Keine Würfelergebnisse gespeichert.` : `${author.mention}\n\`\`\`${table}\`\`\``,
    ],
  };
};
