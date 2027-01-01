import type { Answer, Request } from "../types.ts";

const DEFAULT_SCHIPS = 3;
const MAX_SCHIPS = 99;

/** Takes one of the author's Schips, or says that none is left. */
export async function spendSchip({ author, server, context }: Request): Promise<string | null> {
  const left = (await context.store.getSchips(author.id, server)) ?? DEFAULT_SCHIPS;
  if (left <= 0) return "Keine Schips übrig!";
  await context.store.setSchips(author.id, server, left - 1);
  return null;
}

/** Shows the author's Schips, or sets them to the value. */
export async function schips(value: number | undefined, { author, server, context }: Request): Promise<Answer> {
  const say = (text: string): Answer => ({ send: [`${author.mention} ${text}`] });
  if (value === undefined) {
    const left = (await context.store.getSchips(author.id, server)) ?? DEFAULT_SCHIPS;
    return say(`Schips übrig: ${left}`);
  }
  if (value < 0 || value > MAX_SCHIPS) return say(`Du kannst 0 bis ${MAX_SCHIPS} Schips haben.`);
  await context.store.setSchips(author.id, server, value);
  return say(`Schips übrig: ${value}`);
}
