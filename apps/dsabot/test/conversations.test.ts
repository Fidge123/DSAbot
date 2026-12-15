import { PgStore } from "@dsabot/db";
import { MemoryStore } from "@dsabot/db/memory";
import { startDatabase, type TestDatabase } from "@dsabot/db/testing";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { conversations } from "./conversations.ts";
import { type Conversation, play, title } from "./transcript.ts";

/** Messages whose answers depend on what the store holds. */
const USES_STORE = /^(s?chips?|fate|notes?|notiz|notizen|delete|stats|begone|summon)\b/iu;

function titled(list: readonly Conversation[]): [string, Conversation][] {
  const counts = new Map<string, number>();
  return list.map((conversation) => {
    const name = conversation.map(title).join(" | ");
    const count = (counts.get(name) ?? 0) + 1;
    counts.set(name, count);
    return [count === 1 ? name : `${name} (${count})`, conversation];
  });
}

const groups = Object.entries(conversations).map(([group, list]) => [group, titled(list)] as const);

for (const [group, list] of groups) {
  describe(group, () => {
    test.each(list)("%s", async (_title, conversation) => {
      expect(await play(conversation, new MemoryStore())).toMatchSnapshot();
    });
  });
}

describe("on PostgreSQL", () => {
  let database: TestDatabase | undefined;
  beforeAll(async () => {
    database = await startDatabase();
  });
  afterAll(async () => {
    await database?.stop();
  });

  const storeCases = groups.flatMap(([group, list]) =>
    list
      .filter(([, conversation]) => conversation.some(([content]) => USES_STORE.test(content)))
      .map(([name, conversation]) => [`${group} > ${name}`, conversation] as const),
  );
  test.each(storeCases)("%s", async (_title, conversation) => {
    if (!database) throw new Error("the database did not start");
    await database.reset();
    expect(await play(conversation, new PgStore(database.db))).toBe(await play(conversation, new MemoryStore()));
  });
});
