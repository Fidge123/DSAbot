import { formatStatistics } from "../format.ts";
import type { Answer, Request } from "../types.ts";

export async function stats({ author, server, context }: Request): Promise<Answer> {
  const table = formatStatistics(await context.store.statistics(server));
  return {
    send: [
      table === null ? `${author.mention} Keine Würfelergebnisse gespeichert.` : `${author.mention}\n\`\`\`${table}\`\`\``,
    ],
  };
}
