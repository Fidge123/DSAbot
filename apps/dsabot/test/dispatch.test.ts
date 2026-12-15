import { MemoryStore } from "@dsabot/db/memory";
import { describe, expect, test } from "vitest";
import { type Author, Dispatcher } from "../src/bot/dispatch.ts";

const alrik: Author = { id: "1", tag: "alrik", mention: "<@1>", isMember: true };

async function bot(values: number[] = []) {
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
    isOwner: async () => false,
  });
  const say = async (content: string) =>
    (await dispatcher.handle({ content, author: alrik, channelId: "4711", serverId: "1", fromSelf: false })).send;
  return { store, say, drawn };
}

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

describe("a note outside the 64-bit range", () => {
  const range = "Eine Notiz kann nur Werte von -9223372036854775808 bis 9223372036854775807 speichern.";

  test("is refused with a reply and leaves the note as it was", async () => {
    const { say, store } = await bot();
    expect(await say("note LeP = 9223372036854775807")).toEqual(["<@1> LeP ist jetzt 9223372036854775807."]);
    expect(await say("note LeP -> 1")).toEqual([`<@1> ${range}`]);
    expect(await say("note AsP = -9223372036854775809")).toEqual([`<@1> ${range}`]);
    expect((await store.getNote("LeP", "1"))?.value).toBe(9223372036854775807n);
    expect(await store.getNote("AsP", "1")).toBeNull();
  });

  test("refuses a Schip that would leave it", async () => {
    const { say, store } = await bot([5, 5, 5]);
    await say("note schips_alrik = -9223372036854775808");
    await say("12,12,12@5");
    expect(await say("schips r")).toEqual([`<@1> ${range}`]);
    expect((await store.getNote("schips_alrik", "1"))?.value).toBe(-9223372036854775808n);
  });
});

test("a roll of more than 100 dice is refused", async () => {
  const { say, drawn, store } = await bot();
  expect(await say("60d6+41d6 Feuerball")).toEqual(["<@1> Ein Wurf hat höchstens 100 Würfel."]);
  expect(drawn).toHaveLength(60);
  expect(await store.statistics("1")).toEqual([]);
  expect((await say("100d6"))[0]).toMatch(/^<@1> \n100d6: \[/u);
});

test("a check with more than 10 attributes is refused, not rolled as dice", async () => {
  const { say, drawn } = await bot();
  for (const separator of [",", " ", ", "]) {
    expect(await say(Array(11).fill(12).join(separator))).toEqual(["<@1> Eine Probe hat höchstens 10 Eigenschaften."]);
  }
  expect(drawn).toEqual([]);
  expect(await say("retry")).toEqual([]);
});

test("a check with an attribute above 100 or more than 100 tries is refused", async () => {
  const { say, drawn } = await bot();
  expect(await say("12,12,101@5")).toEqual(["<@1> Eine Eigenschaft hat höchstens den Wert 100."]);
  expect(await say("S101x1h 12,12,12@5")).toEqual(["<@1> Eine Sammelprobe hat höchstens 100 Versuche."]);
  expect(drawn).toEqual([]);
});

test("Schips and Begabung after a cumulative check are refused whatever its unused dice show", async () => {
  const { say } = await bot([10, 10, 10, 20, 20, 1]);
  await say("S1x1h 12,12,12@5");
  expect(await say("schips r")).toEqual(["<@1> Einsatz von Schips bei Sammelproben (bisher) nicht unterstützt"]);
  expect(await say("begabung 1")).toEqual(["<@1> Einsatz von Begabung bei Sammelproben (bisher) nicht unterstützt"]);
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
    expect(await say("begabung 2")).toEqual(
      ["<@1> Wuchtschlag II Die Probe hat nur 1 Würfel."].map((t) => t.replace(" Wuchtschlag II", "")),
    );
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
  const { store, drawn } = await bot();
  const dispatcher = new Dispatcher({
    store,
    wiki: null,
    rng: { int: () => 1 },
    now: () => new Date(),
    isOwner: async () => false,
  });
  const webhook = { ...alrik, isMember: false };
  const say = async (content: string) =>
    (await dispatcher.handle({ content, author: webhook, channelId: "4711", serverId: "1", fromSelf: false })).send;
  for (const content of ["d20", "13 14 15 @ 5", "note LeP", "stats", "Treffer Mensch"]) expect(await say(content)).toEqual([]);
  expect(await say("help")).toHaveLength(1);
  expect(await say("SUMMON")).toEqual(["I am already listening"]);
  expect(drawn).toEqual([]);
});
