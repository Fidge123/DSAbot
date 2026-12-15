import type { WikiHit, WikiSearch } from "@dsabot/db";
import { MemoryStore } from "@dsabot/db/memory";
import { describe, expect, test } from "vitest";
import { type Author, Dispatcher } from "../src/bot/dispatch.ts";
import { wikiAnswer } from "../src/bot/handlers/wiki.ts";

const alrik: Author = { id: "1", tag: "alrik", mention: "<@1>", isMember: true };
const hit = (title: string, score: number, body = ""): WikiHit => ({ title, url: `https://wiki/${title}`, body, score });

async function ask(content: string, wiki: WikiSearch | null) {
  const store = new MemoryStore();
  await store.addChannel({ id: "4711", server: "1", addedAt: new Date(), addedBy: "alrik" });
  const dispatcher = new Dispatcher({ store, wiki, rng: { int: () => 1 }, now: () => new Date(), isOwner: async () => false });
  return (await dispatcher.handle({ content, author: alrik, channelId: "4711", serverId: "1", fromSelf: false })).send;
}

describe("wiki", () => {
  test("says when the search is not set up", async () => {
    expect(await ask("wiki Ausweichen", null)).toEqual(["<@1> Die Wiki-Suche ist nicht eingerichtet."]);
  });

  test("says when the search fails", async () => {
    const failing: WikiSearch = { find: async () => Promise.reject(new Error("timeout")) };
    expect(await ask("wiki (", failing)).toEqual(["<@1> Die Wiki-Suche ist gerade nicht erreichbar."]);
  });

  test("searches the bodies only when no title matches well", async () => {
    const searched: boolean[] = [];
    const search = (titles: WikiHit[]): WikiSearch => ({
      find: async (_term, inBody) => {
        searched.push(inBody);
        return inBody ? [hit("Attacke", 50)] : titles;
      },
    });
    await ask("wiki Ausweichen", search([hit("Ausweichen", 70)]));
    expect(searched).toEqual([false]);
    searched.length = 0;
    expect(await ask("wiki Ausweichen", search([hit("Parade", 40)]))).toEqual([
      "<@1>\nAttacke (50%): <https://wiki/Attacke>\nParade (40%): <https://wiki/Parade>",
    ]);
    expect(searched).toEqual([false, true]);
  });
});

describe("wikiAnswer", () => {
  test("lists hits within 20 points of the best, the shorter title first on a tie", () => {
    const hits = [hit("Ausweichen II", 90), hit("Ausweichen", 90), hit("Parade", 75), hit("Attacke", 70)];
    expect(wikiAnswer("<@1>", hits, [])[0]).toBe(
      [
        "<@1>",
        "Ausweichen (90%): <https://wiki/Ausweichen>",
        "Ausweichen II (90%): <https://wiki/Ausweichen II>",
        "Parade (75%): <https://wiki/Parade>",
      ].join("\n"),
    );
  });

  test("ranks hits found in a body six times higher, and keeps five", () => {
    const titles = [hit("A", 30), hit("B", 25)];
    const bodies = [hit("B", 25), hit("C", 10), hit("D", 9), hit("E", 8), hit("F", 7)];
    const lines = wikiAnswer("<@1>", titles, bodies)[0]?.split("\n").slice(1);
    expect(lines?.map((line) => line.split(" ")[0])).toEqual(["B", "B", "C", "D", "E"]);
  });

  test("adds the text of a good match in messages of up to 2000 characters", () => {
    const body = ["a".repeat(1500), "b".repeat(1500), "c".repeat(10)].join("\n\n");
    const [, ...texts] = wikiAnswer("<@1>", [hit("Ausweichen", 90, body)], []);
    expect(texts).toEqual([`**Ausweichen**\n${"a".repeat(1500)}`, `${"b".repeat(1500)}\n${"c".repeat(10)}`]);
    expect(texts.every((text) => [...text].length <= 2000)).toBe(true);
  });

  test("splits text longer than one message, the line breaks counted", () => {
    const body = ["a".repeat(1985), "b".repeat(4500)].join("\n\n");
    const [, ...texts] = wikiAnswer("<@1>", [hit("Ausweichen", 90, body)], []);
    expect(texts.map((text) => [...text].length)).toEqual([2000, 2000, 2000, 500]);
    expect(texts.join("")).toBe(`**Ausweichen**\n${"a".repeat(1985)}${"b".repeat(4500)}`);
  });
});
