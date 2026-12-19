import type { Store } from "@dsabot/db";
import type { Rng } from "@dsabot/rules";
import { Dispatcher } from "../src/bot/dispatch.ts";
import type { Author } from "../src/bot/types.ts";

export type Message = readonly [content: string, dice?: readonly number[], author?: string];
export type Conversation = readonly Message[];

export const NOW = new Date("2026-01-01T12:00:00Z");
const CHANNEL = "4711";
const SERVER = "123456789";

function author(name: string): Author {
  return { id: name, tag: `${name}#${SERVER}`, mention: `@${name}`, isMember: true };
}

class ScriptedRng implements Rng {
  private values: number[] = [];
  drawn: string[] = [];

  load(values: readonly number[]): void {
    this.values = [...values];
    this.drawn = [];
  }

  get remaining(): number {
    return this.values.length;
  }

  int(min: number, max: number): number {
    const die = min === 1 ? `d${max}` : `${min}..${max}`;
    const value = this.values.shift();
    if (value === undefined) throw new Error(`drew a ${die}, but the conversation has no more dice`);
    if (value < min || value > max) throw new Error(`drew a ${die}, but the next die is ${value}`);
    this.drawn.push(`${die}=${value}`);
    return value;
  }
}

function indent(text: string, marker: string): string {
  return text
    .split("\n")
    .map((line, i) => (i === 0 ? marker : "  ") + line)
    .join("\n");
}

export async function play(conversation: Conversation, store: Store): Promise<string> {
  const rng = new ScriptedRng();
  const dispatcher = new Dispatcher({ store, wiki: null, rng, now: () => NOW, isOwner: async () => false });
  const say = async ([content, dice = [], name = "Alrik"]: Message) => {
    rng.load(dice);
    const addressed = content.startsWith("@Phex ");
    const reply = await dispatcher.handle({
      content: addressed ? content.slice("@Phex ".length) : content,
      addressed,
      author: author(name),
      channelId: CHANNEL,
      serverId: SERVER,
      fromSelf: false,
    });
    if (rng.remaining > 0) throw new Error(`${JSON.stringify(content)} left ${rng.remaining} of its dice`);
    return reply.send;
  };
  await say(["@Phex SUMMON"]);
  const lines: string[] = [];
  for (const message of conversation) {
    const [content, , name = "Alrik"] = message;
    const sent = await say(message);
    lines.push(indent(name === "Alrik" ? content : `${name}: ${content}`, "> "));
    if (rng.drawn.length > 0) lines.push(`  dice ${rng.drawn.join(" ")}`);
    lines.push(...(sent.length > 0 ? sent.map((text) => indent(text, "< ")) : ["  (no answer)"]));
  }
  return lines.join("\n");
}

export function title([content, , name]: Message): string {
  const text = content.trim() === "" ? JSON.stringify(content) : content.replaceAll("\n", "⏎");
  return name ? `${name}: ${text}` : text;
}
