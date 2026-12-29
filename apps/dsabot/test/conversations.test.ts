import { PgStore } from "@dsabot/db";
import { MemoryStore } from "@dsabot/db/memory";
import { startDatabase, type TestDatabase } from "@dsabot/db/testing";
import { beforeAll, describe, expect, test } from "vitest";
import { conversations } from "./conversations.ts";
import { type Conversation, play, title } from "./transcript.ts";

const USES_STORE = /^(s?chips?|fate|notes?|notiz|notizen|delete|stats)\b/iu;

const name = (conversation: Conversation) => conversation.map(title).join(" | ");

for (const [group, list] of Object.entries(conversations)) {
  describe(group, () => {
    for (const conversation of list) {
      test(name(conversation), async () => {
        expect(await play(conversation, new MemoryStore())).toMatchSnapshot();
      });
    }
  });
}

describe("on PostgreSQL", () => {
  let database: TestDatabase;
  beforeAll(async () => {
    database = await startDatabase();
    return database.stop;
  });

  for (const conversation of Object.values(conversations).flat()) {
    if (!conversation.some(([content]) => USES_STORE.test(content))) continue;
    test(name(conversation), async () => {
      await database.reset();
      expect(await play(conversation, new PgStore(database.db))).toBe(await play(conversation, new MemoryStore()));
    });
  }
});
