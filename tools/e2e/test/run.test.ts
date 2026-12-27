import { Dispatcher } from "@dsabot/app/dispatch";
import { cryptoRng } from "@dsabot/app/rng";
import { MemoryStore } from "@dsabot/db/memory";
import { describe, expect, test } from "vitest";
import { CASES, type Case, NOT_SUMMONED } from "../src/cases.ts";
import { type DiscordMessage, Rest } from "../src/rest.ts";
import { Mismatch, Runner } from "../src/run.ts";

const DRIVER = "1001";
const BOT = "2002";

class FakeChannel {
  readonly messages: DiscordMessage[] = [];
  private nextId = 1n;
  private readonly store = new MemoryStore();
  readonly dispatcher: Dispatcher;

  constructor() {
    this.dispatcher = new Dispatcher({
      store: this.store,
      wiki: null,
      rng: cryptoRng,
      now: () => new Date(),
    });
  }

  summon() {
    return this.store.addChannel({ id: "4711", server: "1", addedAt: new Date(), addedBy: "driver" });
  }

  private post(authorId: string, content: string): DiscordMessage {
    // Discord trims messages.
    const message = { id: String(this.nextId++), content: content.trim(), author: { id: authorId } };
    this.messages.push(message);
    return message;
  }

  async me() {
    return { id: DRIVER, username: "driver" };
  }

  async send(_channel: string, content: string) {
    const sent = this.post(DRIVER, content);
    const reply = await this.dispatcher.handle({
      content,
      author: { id: DRIVER, tag: "Phex Testing Runner#3592", mention: `<@${DRIVER}>`, isMember: true },
      channelId: "4711",
      serverId: "1",
      fromSelf: false,
    });
    for (const text of reply.send) this.post(BOT, text);
    return sent;
  }

  async after(_channel: string, id: string) {
    return this.messages.filter((m) => BigInt(m.id) > BigInt(id));
  }
}

function runner(channel: FakeChannel, log: string[] = []) {
  let clock = 0;
  return new Runner(channel, {
    channelId: "4711",
    now: () => clock,
    sleep: async (ms) => {
      clock += ms;
    },
    log: (line) => log.push(line),
  });
}

describe("the cases", () => {
  test("pass against the TypeScript dispatch, whatever the dice", async () => {
    for (let i = 0; i < 200; i++) {
      const channel = new FakeChannel();
      await runner(channel).run([NOT_SUMMONED]);
      await channel.summon();
      await runner(channel).run(CASES);
    }
  });

  test("log each step", async () => {
    const log: string[] = [];
    await runner(new FakeChannel(), log).run([NOT_SUMMONED]);
    expect(log).toEqual(["silent in a channel that was not summoned", '  ✓ "d20" → 0 replies']);
  });
});

describe("the runner fails", () => {
  const help: Case = { name: "help", steps: [{ send: "help", expect: ["{m} Würfelhelfer.*"] }] };

  test("when the bot stays silent", async () => {
    await expect(runner(new FakeChannel()).run([help])).rejects.toThrow(/expected 1 replies, got 0/);
  });

  test("when a reply does not match", async () => {
    const channel = new FakeChannel();
    await channel.summon();
    const wrong: Case = { name: "wrong", steps: [{ send: "help", expect: ["Hello"] }] };
    await expect(runner(channel).run([wrong])).rejects.toThrow(Mismatch);
  });

  test("when the bot answers where it should not", async () => {
    const channel = new FakeChannel();
    await channel.summon();
    await expect(runner(channel).run([NOT_SUMMONED])).rejects.toThrow(/expected 0 replies, got 1/);
  });
});

test("the runner spaces messages to stay under the rate limit", async () => {
  const channel = new FakeChannel();
  await channel.summon();
  const sends: number[] = [];
  let clock = 0;
  const original = channel.send.bind(channel);
  channel.send = async (c, content) => {
    sends.push(clock);
    return original(c, content);
  };
  const timed = new Runner(channel, {
    channelId: "4711",
    now: () => clock,
    sleep: async (ms) => {
      clock += ms;
    },
    log: () => {},
    quietMs: 0,
  });
  await timed.run(CASES.slice(0, 3));
  const gaps = sends.slice(1).map((t, i) => t - (sends[i] as number));
  expect(Math.min(...gaps)).toBeGreaterThanOrEqual(1200);
});

describe("Rest", () => {
  test("waits out a 429 and sends the bot token", async () => {
    const calls: [string, RequestInit][] = [];
    const slept: number[] = [];
    const responses = [
      new Response(JSON.stringify({ retry_after: 0.5 }), { status: 429 }),
      new Response(JSON.stringify({ id: "1", content: "help", author: { id: DRIVER } }), { status: 200 }),
    ];
    const rest = new Rest("secret", {
      fetch: async (url, init) => {
        calls.push([url, init]);
        return responses.shift() as Response;
      },
      sleep: async (ms) => {
        slept.push(ms);
      },
    });
    expect((await rest.send("4711", "help")).id).toBe("1");
    expect(slept).toEqual([600]);
    expect(calls).toHaveLength(2);
    const [url, init] = calls[0] as [string, RequestInit];
    expect(url).toBe("https://discord.com/api/v10/channels/4711/messages");
    expect((init.headers as Record<string, string>).authorization).toBe("Bot secret");
    expect(JSON.parse(init.body as string)).toEqual({ content: "help", allowed_mentions: { parse: [] } });
  });

  test("orders messages oldest first and reports errors", async () => {
    const page = [
      { id: "30", content: "c", author: { id: BOT } },
      { id: "4", content: "a", author: { id: BOT } },
    ];
    const ok = new Rest("t", { fetch: async () => new Response(JSON.stringify(page)) });
    expect((await ok.after("1", "3")).map((m) => m.id)).toEqual(["4", "30"]);
    const failing = new Rest("t", { fetch: async () => new Response("Missing Access", { status: 403 }) });
    await expect(failing.me()).rejects.toThrow("GET /users/@me: 403 Missing Access");
  });
});
