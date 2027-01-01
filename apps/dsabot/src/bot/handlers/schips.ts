import type { SchipsCommand } from "../command.ts";
import type { Answer, Request } from "../types.ts";

const DEFAULT_SCHIPS = 3;
const MAX_SCHIPS = 99;

async function schipsLeft(userId: string, { server, context }: Request): Promise<number> {
  return (await context.store.getSchips(userId, server)) ?? DEFAULT_SCHIPS;
}

/** Takes one of the author's Schips, or says that none is left. */
export async function spendSchip(request: Request): Promise<string | null> {
  const { author, server, context } = request;
  const left = await schipsLeft(author.id, request);
  if (left <= 0) return "Keine Schips übrig!";
  await context.store.setSchips(author.id, server, left - 1);
  return null;
}

/** Shows the Schips of a player, by default the author, or changes them for an admin. */
export async function schips({ change, player }: SchipsCommand, request: Request): Promise<Answer> {
  const { author, server, context } = request;
  const say = (text: string): Answer => ({ send: [`${author.mention} ${text}`] });
  const userId = player ?? author.id;
  let left = await schipsLeft(userId, request);
  if (change) {
    if (!(await author.isAdmin?.())) return say("Nur Admins können Schips ändern.");
    left = change.add ? left + change.value : change.value;
    if (left < 0 || left > MAX_SCHIPS) return say(`Möglich sind 0 bis ${MAX_SCHIPS} Schips.`);
    await context.store.setSchips(userId, server, left);
  }
  return say(userId === author.id ? `Schips übrig: ${left}` : `Schips von <@${userId}>: ${left}`);
}
