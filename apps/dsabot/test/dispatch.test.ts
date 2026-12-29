import { MemoryStore } from "@dsabot/db/memory";
import { describe, expect, test } from "vitest";
import { Dispatcher } from "../src/bot/dispatch.ts";
import type { Author } from "../src/bot/types.ts";

const alrik: Author = { id: "1", tag: "alrik", mention: "<@1>", isMember: true };

async function bot(values: number[] = [], author = alrik) {
  const store = new MemoryStore();
  await store.addChannel({ id: "4711", server: "1", addedAt: new Date(), addedBy: "alrik" });
  const queue = [...values];
  const drawn: number[] = [];
  const dispatcher = new Dispatcher({
    store,
    wiki: null,
    rng: {
      int: () => {
        const value = queue.shift() ?? 10;
        drawn.push(value);
        return value;
      },
    },
    now: () => new Date("2026-01-01T12:00:00Z"),
  });
  const reply = (content: string) => dispatcher.handle({ content, author, channelId: "4711", serverId: "1", fromSelf: false });
  const say = async (content: string) => (await reply(content)).send;
  return { dispatcher, store, say, reply, drawn };
}

test.each([
  ["Schips Reroll Keep Reroll", "Schips rkr"],
  ["Aptitude 1", "Begabung 1"],
  ["Incompetent", "Unfähig"],
])("%s is the same follow-up as %s", async (long, short) => {
  const replies = await Promise.all(
    [long, short].map(async (followUp) => {
      const { say } = await bot([20, 1, 18, 3, 15]);
      await say("14 14 15 @ 10-1-2 Kraftakt");
      return say(followUp);
    }),
  );
  expect(replies[0]).toEqual(replies[1]);
  expect(replies[0]?.[0]).toContain("Würfel:");
});

describe("buttons under a check", () => {
  test.each([
    [
      "a failed check offers Schips for the dice above their EEW",
      "14 14 15 @ 10-1-2",
      [20, 1, 18],
      [{ kind: "schips", rolls: [20, 1, 18], failed: [0, 2] }],
    ],
    ["a failed attribute check offers Schips", "12,12 - 1", [15, 8], [{ kind: "schips", rolls: [15, 8], failed: [0] }]],
    ["a passed check has none", "14 14 15 @ 10-1-2", [8, 12, 13], []],
    ["a botch has none", "14 14 15 @ 10-1-2", [20, 20, 1], []],
    ["an impossible check has none", "4 5 15 @ 12 -4", [19, 2, 14], []],
    ["a cumulative check has none", "S1x1h 12,12,12@2", [20, 20, 1, 5, 5, 5], []],
    ["a routine check offers Force", "14 14 15 @ 17 -2", [5, 18, 16], [{ kind: "force" }]],
  ])("%s", async (_name, content, dice, actions) => {
    const { reply } = await bot(dice);
    expect((await reply(content)).actions).toEqual(actions);
  });

  test("a refused follow-up leaves the buttons of the last check", async () => {
    const { reply } = await bot([20, 1, 18]);
    await reply("note schips_alrik = 0");
    await reply("14 14 15 @ 10-1-2");
    expect(await reply("Schips rkr")).toEqual({ send: ["<@1> Keine Schips übrig!"] });
  });
});

describe("note without a value", () => {
  test("shows the note", async () => {
    const { say } = await bot();
    await say("note:LeP->30");
    expect(await say("note LeP")).toEqual(["<@1> LeP ist 30."]);
  });

  test("says when there is none", async () => {
    const { say } = await bot();
    expect(await say("note LeP")).toEqual(["<@1> Es gibt keine Notiz LeP."]);
  });
});

test("a long list of notes is one reply, which deliver splits", async () => {
  const { say } = await bot();
  for (let i = 0; i < 80; i++) await say(`note:Vorrat_${i}->${i}`);
  const messages = await say("notes");
  expect(messages).toHaveLength(1);
  expect(messages[0]?.startsWith("<@1>\n```Vorrat_0 ")).toBe(true);
  expect(messages[0]?.match(/Vorrat_\d+ /g)).toHaveLength(80);
});

describe("a note outside -1000000 to 1000000", () => {
  const range = "Eine Notiz kann nur Werte von -1000000 bis 1000000 speichern.";

  test("is refused with a reply and leaves the note as it was", async () => {
    const { say, store } = await bot();
    expect(await say("note LeP = 1000000")).toEqual(["<@1> LeP ist jetzt 1000000."]);
    expect(await say("note LeP -> 1")).toEqual([`<@1> ${range}`]);
    expect(await say("note AsP = -1000001")).toEqual([`<@1> ${range}`]);
    expect(await say(`note AsP = ${"9".repeat(100)}`)).toEqual([`<@1> ${range}`]);
    expect((await store.getNote("LeP", "1"))?.value).toBe(1000000n);
    expect(await store.getNote("AsP", "1")).toBeNull();
  });
});

test("Schips below 0 and Schips on an impossible check are refused", async () => {
  const { say, store } = await bot([5, 5, 5, 20, 20, 20]);
  await say("12,12,12@5");
  await say("note schips_alrik = -2");
  expect(await say("schips r")).toEqual(["<@1> Keine Schips übrig!"]);
  await say("note schips_alrik = 2");
  await say("4 5 15 @ 12 -4");
  expect(await say("schips rrr")).toEqual(["<@1> Die Probe war nicht möglich, es gibt nichts neu zu würfeln."]);
  expect((await store.getNote("schips_alrik", "1"))?.value).toBe(2n);
});

test("retry leaves the checks of others alone", async () => {
  const { dispatcher, say } = await bot();
  await say("12,12,12@5");
  const retry = { content: "retry", author: { ...alrik, id: "2" }, channelId: "4711", serverId: "1", fromSelf: false };
  expect(await dispatcher.handle(retry)).toEqual({ send: [] });
});

test("the bot does not answer itself", async () => {
  const { dispatcher } = await bot();
  const own = { content: "1d6", author: alrik, channelId: "4711", serverId: "1", fromSelf: true };
  expect(await dispatcher.handle(own)).toEqual({ send: [] });
});

test.each(["15 - Dolch", "12,12,12 - Willenskraft"])("%s is a check with a comment", async (content) => {
  const { reply } = await bot();
  expect((await reply(content)).rolls?.[0]?.rollType).toMatch(/Check$/);
});

test("a roll of more than 100 dice is refused", async () => {
  const { say, drawn, store } = await bot();
  expect(await say("60d6+41d6 Feuerball")).toEqual(["<@1> Ein Wurf hat höchstens 100 Würfel."]);
  expect(drawn).toHaveLength(60);
  expect(await store.statistics("1")).toEqual([]);
  expect((await say("100d6"))[0]).toMatch(/^<@1> \n100d6: \[/u);
});

test("a calculation that cannot be done gets a reply, other text none", async () => {
  const { say, store } = await bot();
  expect(await say("1d1001")).toEqual(["<@1> Ein Würfel hat höchstens 1000 Seiten."]);
  expect(await say("4/0")).toEqual(["<@1> Durch 0 kann nicht geteilt werden."]);
  expect(await say("dann los")).toEqual([]);
  expect(await store.statistics("1")).toEqual([]);
});

test("chat about notes is no command", async () => {
  const { say } = await bot();
  for (const content of ["Notizen.", "Notizbuch.", "Note 2.5"]) expect(await say(content)).toEqual([]);
});

test("a message starting with ! is no roll or check", async () => {
  const { say, drawn } = await bot();
  for (const content of ["!2d6", "! 14 14 15 @ 10", "!S5x5KR 12,12,12@2"]) expect(await say(content)).toEqual([]);
  expect(drawn).toEqual([]);
});

test("15 + 2d6 is a dice roll, not an attribute check", async () => {
  const { say } = await bot([3, 4]);
  expect(await say("15 + 2d6")).toEqual(["<@1> \n2d6: [3 + 4]\nErgebnis: **22**"]);
});

test("a check with more than 10 attributes is refused, not rolled as dice", async () => {
  const { say, drawn } = await bot();
  for (const separator of [",", " ", ", "]) {
    expect(await say(Array(11).fill(12).join(separator))).toEqual(["<@1> Eine Probe hat höchstens 10 Eigenschaften."]);
  }
  expect(drawn).toEqual([]);
  expect(await say("retry")).toEqual([]);
});

test("Schips and Begabung after a cumulative check are refused whatever its unused dice show", async () => {
  const { say } = await bot([10, 10, 10, 20, 20, 1]);
  await say("S1x1h 12,12,12@5");
  expect(await say("schips r")).toEqual(["<@1> Einsatz von Schips bei Sammelproben (bisher) nicht unterstützt"]);
  expect(await say("begabung 1")).toEqual(["<@1> Einsatz von Begabung bei Sammelproben (bisher) nicht unterstützt"]);
});

test("Schips cost nothing without a die to reroll", async () => {
  const { say, store } = await bot();
  await say("14 14 15 @ 17 -2");
  for (const followUp of ["schips rrr", "begabung 1", "unfähig"]) {
    expect(await say(followUp)).toEqual([
      "<@1> Das war eine Routineprobe ohne Würfelwurf. Mit Force kannst du sie auswürfeln.",
    ]);
  }
  await say("force");
  expect(await say("schips kkk")).toEqual(["<@1> Wähle mindestens einen Würfel zum Neuwürfeln."]);
  expect(await store.getNote("schips_alrik", "1")).toBeNull();
  expect((await say("Schips RKK"))[0]).toContain("Würfel:");
});

describe("rerolls of dice the check does not have", () => {
  test("Schips cost nothing and roll nothing", async () => {
    const { say, store, drawn } = await bot([5, 6]);
    await say("12,12");
    expect(await say("schips rkr")).toEqual(["<@1> Die Probe hat nur 2 Würfel."]);
    expect(drawn).toHaveLength(2);
    expect(await store.getNote("schips_alrik", "1")).toBeNull();
    expect((await say("schips rrk"))[0]).toContain("Würfel:");
    expect((await store.getNote("schips_alrik", "1"))?.value).toBe(2n);
  });

  test("Begabung rolls nothing", async () => {
    const { say, drawn } = await bot([5]);
    await say("17-4 Wuchtschlag II");
    expect(await say("begabung 2")).toEqual(["<@1> Die Probe hat nur 1 Würfel."]);
    expect(drawn).toHaveLength(1);
  });
});

describe("retry, repeat and force", () => {
  test.each(["please retry that", "I'll repeat it", "unforced"])(
    "ignore %s, which does not start with the word",
    async (content) => {
      const { say, drawn } = await bot();
      await say("13 14 15 @ 5 Kraftakt");
      const before = drawn.length;
      expect(await say(content)).toEqual([]);
      expect(drawn).toHaveLength(before);
    },
  );

  test.each(["retry", "Retry that", "repeat", "force it"])("answer %s", async (content) => {
    const { say } = await bot([1, 2, 3]);
    await say("13 14 15 @ 5 Kraftakt");
    expect(await say(content)).toEqual([expect.stringContaining("<@1> Kraftakt\n```py\n")]);
  });
});

test("webhooks may only use the commands for everyone", async () => {
  const { say, drawn } = await bot([], { ...alrik, isMember: false });
  for (const content of ["d20", "13 14 15 @ 5", "note LeP", "stats", "Treffer Mensch"]) expect(await say(content)).toEqual([]);
  expect(await say("help")).toHaveLength(1);
  expect(drawn).toEqual([]);
});
