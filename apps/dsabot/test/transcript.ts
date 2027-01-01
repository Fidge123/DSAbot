import type { Store } from "@dsabot/db";
import { Dispatcher } from "../src/bot/dispatch.ts";
import type { Author } from "../src/bot/types.ts";
import { NO_WIKI } from "./dispatcher.ts";

export type Message = readonly [content: string, dice?: readonly number[], author?: string];
export type Conversation = readonly Message[];

export const NOW = new Date("2026-01-01T12:00:00Z");
const CHANNEL = "4711";
const SERVER = "123456789";

function author(name: string): Author {
  return { id: name, tag: `${name}#${SERVER}`, mention: `@${name}`, isMember: true, isAdmin: false };
}

export async function play(conversation: Conversation, store: Store): Promise<string> {
  let dice: number[] = [];
  let drawn: string[] = [];
  const int = (_min: number, sides: number) => {
    const value = dice.shift();
    if (value === undefined || value > sides) throw new Error(`drew a d${sides}, but the next die is ${value}`);
    drawn.push(`d${sides}=${value}`);
    return value;
  };
  const dispatcher = new Dispatcher({ store, wiki: NO_WIKI, rng: { int }, now: () => NOW });
  await store.addChannel({ id: CHANNEL, server: SERVER, addedAt: NOW, addedBy: "Alrik" });
  const lines: string[] = [];
  for (const message of conversation) {
    const [content, scripted = [], name = "Alrik"] = message;
    dice = [...scripted];
    drawn = [];
    const { send } = await dispatcher.handle(content, { author: author(name), channelId: CHANNEL, serverId: SERVER });
    if (dice.length > 0) throw new Error(`${content} left ${dice.length} of its dice`);
    lines.push(`> ${title(message)}`);
    if (drawn.length > 0) lines.push(`  dice ${drawn.join(" ")}`);
    lines.push(...(send.length > 0 ? send.map((text) => `< ${text.replaceAll("\n", "\n  ")}`) : ["  (no answer)"]));
  }
  return lines.join("\n");
}

export function title([content, , name]: Message): string {
  return name ? `${name}: ${content}` : content;
}
