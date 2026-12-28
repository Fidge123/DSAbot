import type { WikiSearch } from "@dsabot/db";
import { MemoryStore } from "@dsabot/db/memory";
import {
  type AutocompleteInteraction,
  type ChatInputCommandInteraction,
  type Client,
  type Interaction,
  MessageFlags,
  PermissionFlagsBits,
} from "discord.js";
import { describe, expect, test, vi } from "vitest";
import { Dispatcher } from "../src/bot/dispatch.ts";
import { LastChecks, onInteraction, type Posted } from "../src/discord.ts";
import {
  COMMANDS,
  NO_CHECK,
  NOT_SUMMONED,
  NOT_UNDERSTOOD,
  onAutocomplete,
  onSlashCommand,
  textCommand,
} from "../src/slash.ts";

type Values = Record<string, string | number>;

function optionsOf(values: Values, subcommand?: string) {
  const get = (name: string) => values[name] ?? null;
  return {
    getString: get,
    getInteger: get,
    getSubcommand: () => subcommand,
  } as unknown as ChatInputCommandInteraction["options"];
}

function table({ dice = [], wiki = null }: { dice?: number[]; wiki?: WikiSearch | null } = {}) {
  const store = new MemoryStore();
  const dispatcher = new Dispatcher({ store, wiki, rng: { int: () => dice.shift() ?? 10 }, now: () => new Date(0) });
  const lastChecks = new LastChecks(vi.fn(async (_posted: Posted) => undefined));
  const place = { channelId: "4711", guildId: "1", user: { id: "42", username: "alrik", discriminator: "0" } };
  const run = async (commandName: string, values: Values = {}, subcommand?: string) => {
    const interaction = {
      ...place,
      commandName,
      options: optionsOf(values, subcommand),
      reply: vi.fn(),
      deferReply: vi.fn(),
      editReply: vi.fn(async (_message: unknown) => ({ id: "100" })),
      followUp: vi.fn(async (_message: unknown) => ({ id: "101" })),
    };
    await onSlashCommand(dispatcher, lastChecks, interaction as unknown as ChatInputCommandInteraction);
    return interaction;
  };
  const complete = async (commandName: string, focused: string) => {
    const respond = vi.fn(async (_choices: { name: string; value: string }[]) => undefined);
    const interaction = { ...place, commandName, options: { getFocused: () => focused }, respond };
    await onAutocomplete(dispatcher, interaction as unknown as AutocompleteInteraction);
    return respond.mock.lastCall?.[0].map(({ value }) => value);
  };
  return { run, complete, dispatcher, lastChecks, place };
}

test("only admins may use /summon and /begone by default", () => {
  const restricted = COMMANDS.map((command) => command.toJSON()).filter((command) => command.default_member_permissions);
  expect(restricted.map((command) => [command.name, command.default_member_permissions])).toEqual([
    ["summon", String(PermissionFlagsBits.Administrator)],
    ["begone", String(PermissionFlagsBits.Administrator)],
  ]);
});

test("the bot answers between /summon and /begone", async () => {
  const { run } = table();
  const refusal = { content: NOT_SUMMONED, flags: MessageFlags.Ephemeral };
  expect((await run("w", { wurf: "1d6" })).reply).toHaveBeenCalledWith(refusal);
  expect((await run("summon")).reply).toHaveBeenCalledWith("I'm listening for rolls here!");
  expect((await run("summon")).reply).toHaveBeenCalledWith("I am already listening");
  expect((await run("w", { wurf: "1d6" })).editReply).toHaveBeenCalledOnce();
  expect((await run("begone")).reply).toHaveBeenCalledWith("I have left");
  expect((await run("begone")).reply).toHaveBeenCalledWith(refusal);
});

test.each([
  ["w", { wurf: "3w6+3 Axt" }, undefined, "3w6+3 Axt"],
  [
    "probe",
    { eigenschaften: "12,12,14", fw: 4, modifikator: -1, kommentar: "Kraftakt" },
    undefined,
    "12,12,14 @ 4 -1 +0FP Kraftakt",
  ],
  ["probe", { eigenschaften: "12", kommentar: "2 Orks" }, undefined, "12 +0 2 Orks"],
  ["probe", { eigenschaften: "12,12,14", fw: 4, "fp-modifikator": 2 }, undefined, "12,12,14 @ 4 +0 +2FP"],
  [
    "sammelprobe",
    {
      versuche: 5,
      zeit: 30,
      einheit: "Min",
      eigenschaften: "12,12,12",
      fw: 2,
      "fp-modifikator": -1,
      kommentar: "Wildnisleben",
    },
    undefined,
    "S5x30 Min 12,12,12 @ 2 +0 -1FP Wildnisleben",
  ],
  ["schips", { würfel: "Rkr" }, undefined, "schips rkr"],
  ["begabung", { würfel: 2 }, undefined, "begabung 2"],
  ["unfähig", {}, undefined, "unfähig"],
  ["trefferzone", { art: "humanoid", größe: "klein" }, undefined, "trefferzone humanoid klein"],
  ["notiz", {}, "liste", "notizen"],
  ["notiz", { name: "LeP" }, "zeigen", "notiz LeP"],
  ["notiz", { name: "LeP Alrik", wert: -3 }, "setzen", "notiz LeP_Alrik=-3"],
  ["notiz", { name: "LeP", wert: 5 }, "ändern", "notiz LeP->5"],
  ["notiz", { name: "LeP" }, "löschen", "delete notiz LeP"],
  ["stats", {}, undefined, "stats"],
  ["wiki", { suche: "Ausweichen" }, undefined, "wiki Ausweichen"],
])("/%s %o %s is %s", (name, values, subcommand, text) => {
  expect(textCommand(name, optionsOf(values as Values, subcommand))).toBe(text);
});

describe("answers", () => {
  test("a comment that starts with a number is not an attribute", async () => {
    const { run } = table({ dice: [5] });
    await run("summon");
    const { editReply } = await run("probe", { eigenschaften: "12", kommentar: "2 Orks" });
    expect(editReply.mock.lastCall?.[0]).toMatchObject({ content: expect.stringMatching(/^<@42> 2 Orks\n```py\nEEW: +12\n/) });
  });

  test("FP modifiers count and a cumulative check is rolled", async () => {
    const { run } = table();
    await run("summon");
    const check = await run("probe", { eigenschaften: "12,12,12", fw: 4, modifikator: -1, "fp-modifikator": 2 });
    expect(check.editReply.mock.lastCall?.[0]).toMatchObject({ content: expect.stringContaining("= 6 FP") });
    const options = { versuche: 2, zeit: 30, einheit: "Min", eigenschaften: "12,12,12", fw: 2, kommentar: "Wildnisleben" };
    const { editReply } = await run("sammelprobe", options);
    expect(editReply.mock.lastCall?.[0]).toMatchObject({
      content: expect.stringMatching(/^<@42> Wildnisleben\n[\s\S]*Runde +2:/),
    });
  });

  test("a check has buttons that work", async () => {
    const { run, dispatcher, lastChecks, place } = table({ dice: [20, 1, 18] });
    await run("summon");
    const { editReply } = await run("probe", { eigenschaften: "14 14 15", fw: 10, modifikator: -3 });
    expect(editReply.mock.lastCall?.[0]).toMatchObject({ components: [expect.anything()] });
    const showModal = vi.fn();
    const click = { ...place, isButton: () => true, customId: "schips", message: { id: "100" }, showModal };
    await onInteraction(dispatcher, lastChecks, click as unknown as Interaction<"cached"> & { client: Client });
    expect(showModal).toHaveBeenCalledOnce();
  });

  test("/retry, /begabung and /schips follow up on the last check", async () => {
    const { run } = table({ dice: [20, 1, 18, 19, 9, 16, 3, 7] });
    await run("summon");
    expect((await run("retry")).editReply).toHaveBeenCalledWith(NO_CHECK);
    await run("probe", { eigenschaften: "14 14 15", fw: 10 });
    const rolled = async (name: string, values?: Values) => (await run(name, values)).editReply.mock.lastCall?.[0];
    expect(await rolled("retry")).toMatchObject({ content: expect.stringMatching(/Würfel: +19 +9 +16\n/) });
    expect(await rolled("begabung", { würfel: 1 })).toMatchObject({ content: expect.stringMatching(/Würfel: +3 +9 +16\n/) });
    expect(await rolled("schips", { würfel: "kkr" })).toMatchObject({ content: expect.stringMatching(/Würfel: +3 +9 +7\n/) });
  });

  test("a long answer follows up in more messages", async () => {
    const body = ["a".repeat(1500), "b".repeat(1500)].join("\n\n");
    const hit = { title: "Ausweichen", url: "https://wiki/Ausweichen", body, score: 100 };
    const { run } = table({ wiki: { find: async () => [hit], titles: async () => [] } });
    await run("summon");
    const { editReply, followUp } = await run("wiki", { suche: "Ausweichen" });
    expect(editReply).toHaveBeenCalledOnce();
    expect(followUp).toHaveBeenCalledTimes(2);
  });

  test("a command that makes no sense gets an answer too", async () => {
    const { run } = table();
    await run("summon");
    expect((await run("w", { wurf: "Axt" })).editReply).toHaveBeenCalledWith(NOT_UNDERSTOOD);
  });
});

describe("autocomplete", () => {
  test("offers the notes the commands can name", async () => {
    const { run, complete, dispatcher } = table();
    await run("summon");
    await run("notiz", { name: "LeP_Alrik", wert: 30 }, "setzen");
    await run("notiz", { name: "Gold", wert: 5 }, "setzen");
    const schips = { key: "schips_al.rik", server: "1", value: 3n, changedAt: new Date(), changedBy: "al.rik" };
    await dispatcher.context.store.putNote(schips);
    expect(await complete("notiz", "alrik")).toEqual(["LeP_Alrik"]);
    expect(await complete("notiz", "")).toEqual(["Gold", "LeP_Alrik"]);
  });

  test("offers wiki titles that fit into a choice, but nothing where the bot was not summoned", async () => {
    const { run, complete } = table({ wiki: { find: async () => [], titles: async () => ["Ausweichen", "x".repeat(101)] } });
    expect(await complete("wiki", "aus")).toEqual([]);
    await run("summon");
    expect(await complete("wiki", "aus")).toEqual(["Ausweichen"]);
  });
});
