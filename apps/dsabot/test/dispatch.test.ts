import { describe, expect, test, vi } from "vitest";
import { Dispatcher } from "../src/bot/dispatch.ts";
import { origin, testDispatcher } from "./dispatcher.ts";

async function bot(dice: number[] = []) {
  const queue = [...dice];
  const int = vi.fn(() => queue.shift() ?? 10);
  const dispatcher = await testDispatcher({ rng: { int } });
  const reply = (content: string, author = origin.author) => dispatcher.handle(content, { ...origin, author });
  const say = async (content: string, author = origin.author) => (await reply(content, author)).send;
  return { store: dispatcher.context.store, say, reply, int };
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
    ["a failed attribute check offers Schips", "12,12 - 1", [15, 11], [{ kind: "schips", rolls: [15, 11], failed: [0] }]],
    ["a passed check has none", "14 14 15 @ 10-1-2", [8, 12, 13], []],
    ["a botch has none", "14 14 15 @ 10-1-2", [20, 20, 1], []],
    ["an impossible check has none", "4 5 15 @ 12 -4", [19, 2, 14], []],
    ["a cumulative check has none", "S1x1h 12,12,12@2", [20, 20, 1], []],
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
  const { say } = await bot();
  await say("12,12,12@5");
  expect(await say("retry", { ...origin.author, id: "2" })).toEqual([]);
});

test("retry works after a restart", async () => {
  const dispatcher = await testDispatcher();
  await dispatcher.handle("12,12,12@5", origin);
  const { send } = await new Dispatcher(dispatcher.context).handle("retry", origin);
  expect(send[0]).toMatch(/EEW: +11 +11 +11/);
});

test("chat about notes is no command", async () => {
  const { say } = await bot();
  for (const content of ["Notizen.", "Notizbuch.", "Note 2.5"]) expect(await say(content)).toEqual([]);
});

test("a message starting with ! is no roll or check", async () => {
  const { say } = await bot();
  for (const content of ["!2d6", "! 14 14 15 @ 10", "!S5x5KR 12,12,12@2"]) expect(await say(content)).toEqual([]);
});

test("a check with more than 10 attributes is refused, not rolled as dice", async () => {
  const { say } = await bot();
  expect(await say(Array(11).fill(12).join(","))).toEqual(["<@1> Eine Probe hat höchstens 10 Eigenschaften."]);
  expect(await say("retry")).toEqual([]);
});

test("Unfähig works after a botch, Begabung does not", async () => {
  const { say } = await bot([20, 20, 5, 6]);
  await say("12,12,12@5");
  expect(await say("begabung 1")).toEqual(["<@1> Einsatz von Begabung nach einem Patzer nicht erlaubt"]);
  expect((await say("unfähig"))[0]).toContain("Würfel:");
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

test("Schips for a die the check does not have cost nothing", async () => {
  const { say, store } = await bot([5, 6]);
  await say("12,12");
  expect(await say("schips rkr")).toEqual(["<@1> Die Probe hat nur 2 Würfel."]);
  expect(await store.getNote("schips_alrik", "1")).toBeNull();
  expect((await say("schips rrk"))[0]).toContain("Würfel:");
  expect((await store.getNote("schips_alrik", "1"))?.value).toBe(2n);
});

describe("retry, repeat and force", () => {
  test.each(["please retry that", "I'll repeat it", "unforced"])(
    "ignore %s, which does not start with the word",
    async (content) => {
      const { say } = await bot();
      await say("13 14 15 @ 5 Kraftakt");
      expect(await say(content)).toEqual([]);
    },
  );

  test.each(["retry", "Retry that", "repeat", "force it"])("answer %s", async (content) => {
    const { say } = await bot([1, 2, 3]);
    await say("13 14 15 @ 5 Kraftakt");
    expect(await say(content)).toEqual([expect.stringContaining("<@1> Kraftakt\n```py\n")]);
  });
});

test("webhooks may only use the commands for everyone", async () => {
  const { say, int } = await bot();
  const webhook = { ...origin.author, isMember: false };
  for (const content of ["d20", "13 14 15 @ 5", "note LeP", "stats"]) expect(await say(content, webhook)).toEqual([]);
  expect(await say("help", webhook)).toHaveLength(1);
  expect(int).not.toHaveBeenCalled();
});
