import { PgStore } from "@dsabot/db";
import { startDatabase, type TestDatabase } from "@dsabot/db/testing";
import { dateToStr } from "@dsabot/rules";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { type Author, Dispatcher } from "../src/bot/dispatch.ts";
import { MemoryStore } from "../src/bot/memoryStore.ts";
import type { Store } from "../src/bot/store.ts";
import { loadFixtures, ReplayRng } from "./replay.ts";

const fixtures = loadFixtures();
// The recorder's clock is naive UTC.
const now = new Date(`${fixtures.now}Z`);
const authors: Record<string, Author> = Object.fromEntries(
  Object.entries(fixtures.authors).map(([name, a]) => [name, { id: name, tag: a.str, mention: a.mention, isMember: true }]),
);

let database: TestDatabase | undefined;
const stores: [string, () => Promise<Store>][] = [
  ["in memory", async () => new MemoryStore()],
  [
    "on PostgreSQL",
    async () => {
      if (!database) throw new Error("the database did not start");
      await database.reset();
      return new PgStore(database.db);
    },
  ],
];

beforeAll(async () => {
  database = await startDatabase();
});
afterAll(async () => {
  await database?.stop();
});

describe.each(stores)("answers like the Python bot with notes %s", (_name, createStore) => {
  test.each(fixtures.cases.map((c) => [c.id, c.messages.map((m) => m.content).join(" | "), c] as const))(
    "case %i: %s",
    async (_id, _title, recorded) => {
      const rng = new ReplayRng();
      const dispatcher = new Dispatcher({
        store: await createStore(),
        wiki: null,
        rng,
        now: () => now,
        isOwner: async () => false,
      });
      for (const message of recorded.messages) {
        rng.load(message.dice);
        const handled = dispatcher.handle({
          content: message.content,
          author: authors[message.author] as Author,
          channelId: fixtures.channel,
          serverId: fixtures.server,
          fromSelf: false,
        });
        if (message.error) {
          await expect(handled, `${message.content} should fail like ${message.error}`).rejects.toThrow();
        } else {
          expect((await handled).send, message.content).toEqual(message.sent);
        }
        expect(rng.remaining, `dice left after ${JSON.stringify(message.content)}`).toBe(0);
      }
    },
  );
});

test.each(fixtures.dateToStr)("dateToStr($seconds s) is $text", ({ seconds, text }) => {
  expect(dateToStr(now, new Date(now.getTime() - seconds * 1000))).toBe(text);
});
