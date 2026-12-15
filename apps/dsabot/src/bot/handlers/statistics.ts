import { charLength, formatStatistics, type RollRecord } from "@dsabot/rules";
import { type Handler, MAX_MESSAGE, type Request } from "../types.ts";

const STATS = /^(stats)(?=\n?$)/iu;
const FENCE = "```";

export async function saveRolls({ author, server, context }: Request, records: RollRecord[]): Promise<void> {
  for (const { rollType, rolls, sides } of records) {
    await context.store.saveStatistic({ user: author.tag, rollType, rolls, sides, server, createdAt: context.now() });
  }
}

export function codeBlocks(mention: string, table: string): string[] {
  const messages: string[] = [];
  const render = (lines: string[]) => `${messages.length === 0 ? `${mention}\n` : ""}${FENCE}${lines.join("\n")}${FENCE}`;
  let lines: string[] = [];
  for (const line of table.split("\n")) {
    if (lines.length > 0 && charLength(render([...lines, line])) > MAX_MESSAGE) {
      messages.push(render(lines));
      lines = [];
    }
    if (lines.length > 0 || line !== "" || messages.length === 0) lines.push(line);
  }
  messages.push(render(lines));
  return messages;
}

export const stats: Handler = async ({ author, content, server, context }) => {
  if (!STATS.test(content)) return null;
  const table = formatStatistics(await context.store.statistics(server));
  return table === null ? [`${author.mention} Keine Würfelergebnisse gespeichert.`] : codeBlocks(author.mention, table);
};
