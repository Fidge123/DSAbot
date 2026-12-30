import type { WikiHit, WikiSearch } from "@dsabot/db";
import { describe, expect, test } from "vitest";
import { wikiAnswer } from "../src/bot/handlers/wiki.ts";
import { origin, testDispatcher } from "./dispatcher.ts";

const hit = (title: string, score: number, body = ""): WikiHit => ({ title, url: `https://wiki/${title}`, body, score });

async function ask(content: string, wiki: WikiSearch) {
  return (await (await testDispatcher({ wiki })).handle(content, origin)).send;
}

describe("wiki", () => {
  test("says when the search fails", async () => {
    const failing: WikiSearch = { find: async () => Promise.reject(new Error("timeout")), titles: async () => [] };
    expect(await ask("wiki (", failing)).toEqual(["<@1> Die Wiki-Suche ist gerade nicht erreichbar."]);
  });

  test("searches the bodies only when no title matches well", async () => {
    const searched: boolean[] = [];
    const search = (titles: WikiHit[]): WikiSearch => ({
      find: async (_term, inBody) => {
        searched.push(inBody);
        return inBody ? [hit("Attacke", 50)] : titles;
      },
      titles: async () => [],
    });
    await ask("WIKI Ausweichen", search([hit("Ausweichen", 70)]));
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

  test("ranks hits found in a body six times higher, and lists five pages once each", () => {
    const titles = [hit("A", 50), hit("B", 40)];
    const bodies = [hit("A", 12), hit("B", 25), hit("C", 10), hit("D", 9), hit("E", 8), hit("F", 1)];
    const lines = wikiAnswer("<@1>", titles, bodies)[0]?.split("\n").slice(1);
    expect(lines?.map((line) => line.split(":")[0])).toEqual(["B (25%)", "A (12%)", "C (10%)", "D (9%)", "E (8%)"]);
  });

  test("adds the text of a good match", () => {
    const text = (score: number) => wikiAnswer("<@1>", [hit("Ausweichen", score, "Erstens\n\nZweitens")], [])[1];
    expect(text(81)).toBe("**Ausweichen**\nErstens\nZweitens");
    expect(text(80)).toBeUndefined();
  });
});
