import type { WikiSearch } from "@dsabot/db";
import { MemoryStore } from "@dsabot/db/memory";
import {
  type AutocompleteInteraction,
  type ChatInputCommandInteraction,
  type Interaction,
  MessageFlags,
  PermissionFlagsBits,
  PermissionsBitField,
} from "discord.js";
import { describe, expect, test, vi } from "vitest";
import { Dispatcher } from "../src/bot/dispatch.ts";
import { LastChecks, onInteraction, type Posted } from "../src/discord.ts";
import {
  COMMANDS,
  FAILED,
  NO_ACCESS,
  NO_CHECK,
  NOT_SUMMONED,
  NOT_UNDERSTOOD,
  onAutocomplete,
  onSlashCommand,
  textCommand,
} from "../src/slash.ts";

type Values = Record<string, string | number>;

interface Definition {
  name: string;
  options?: Definition[];
  choices?: { value: string | number }[];
}

/** "notiz setzen" is the subcommand setzen of /notiz. Like Discord, it takes only defined options and choices. */
function commandOf(command: string, values: Values) {
  const [commandName = "", subcommand] = command.split(" ");
  const find = (list: Definition[] = [], name: string) => {
    const found = list.find((definition) => definition.name === name);
    if (!found) throw new Error(`${name} is not defined for /${command}`);
    return found;
  };
  let definition = find(
    COMMANDS.map((builder) => builder.toJSON() as Definition),
    commandName,
  );
  if (subcommand) definition = find(definition.options, subcommand);
  for (const [name, value] of Object.entries(values)) {
    const { choices } = find(definition.options, name);
    if (choices && !choices.some((choice) => choice.value === value)) throw new Error(`${value} is no choice for ${name}`);
  }
  const get = (name: string) => values[find(definition.options, name).name] ?? null;
  const options = { getString: get, getInteger: get, getSubcommand: () => subcommand };
  return { commandName, options: options as unknown as ChatInputCommandInteraction["options"] };
}

function table({ dice = [], wiki = null }: { dice?: number[]; wiki?: WikiSearch | null } = {}) {
  const store = new MemoryStore();
  const dispatcher = new Dispatcher({ store, wiki, rng: { int: () => dice.shift() ?? 10 }, now: () => new Date(0) });
  const lastChecks = new LastChecks(vi.fn(async (_posted: Posted) => undefined));
  const place = { channelId: "4711", guildId: "1", user: { id: "42", username: "alrik", discriminator: "0" } };
  const run = async (command: string, values: Values = {}, permissions = PermissionsBitField.All) => {
    const interaction = {
      ...place,
      ...commandOf(command, values),
      appPermissions: new PermissionsBitField(permissions),
      deferred: false,
      replied: false,
      reply: vi.fn(),
      deferReply: vi.fn(async () => {
        interaction.deferred = true;
      }),
      editReply: vi.fn(async (_message: unknown) => {
        if (!interaction.deferred) throw new Error("not deferred");
        interaction.replied = true;
        return { id: "100" };
      }),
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
  const unseen = await run("summon", {}, PermissionFlagsBits.SendMessages);
  expect(unseen.reply).toHaveBeenCalledWith({ content: NO_ACCESS, flags: MessageFlags.Ephemeral });
  expect((await run("summon")).reply).toHaveBeenCalledWith("I'm listening for rolls here!");
  expect((await run("summon")).reply).toHaveBeenCalledWith("I am already listening");
  expect((await run("w", { wurf: "1d6" })).editReply).toHaveBeenCalledOnce();
  expect((await run("begone")).reply).toHaveBeenCalledWith("I have left");
  expect((await run("begone")).reply).toHaveBeenCalledWith(refusal);
});

test.each([
  ["w", { wurf: "3w6+3 Axt" }, " 3w6+3 Axt"],
  ["probe", { eigenschaften: "12 / 12;14, 9" }, "12,12,14,9"],
  ["probe", { eigenschaften: "12,12", fw: 4 }, ""],
  ["probe", { eigenschaften: "12,12,14 -1" }, ""],
  ["probe", { eigenschaften: "12,12,14", fw: 4, modifikator: -1 }, "12,12,14 @ 4 -1"],
  [
    "sammelprobe",
    { versuche: 5, zeit: 30, einheit: "Min", eigenschaften: "12,12,12", fw: 2, "fp-modifikator": 1, kommentar: "Jagd" },
    "S5x30 Min 12,12,12 @ 2 +1FP \u200bJagd",
  ],
  ["schips", { würfel: "R k, r" }, "schips rkr"],
  ["schips", { würfel: "1" }, ""],
  ["begabung", { würfel: 2 }, "begabung 2"],
  ["trefferzone", { art: "Humanoid", größe: "klein" }, "trefferzone Humanoid klein"],
  ["notiz liste", {}, "notizen"],
  ["notiz zeigen", { name: "LeP" }, "notiz LeP"],
  ["notiz setzen", { name: "LeP Alrik", wert: -3 }, "notiz LeP_Alrik=-3"],
  ["notiz ändern", { name: "LeP", wert: 5 }, "notiz LeP->5"],
  ["notiz löschen", { name: "LeP" }, "delete notiz LeP"],
  ["stats", {}, "stats"],
  ["help", {}, "help"],
  ["unfähig", {}, "unfähig"],
  ["repeat", {}, "repeat"],
  ["wiki", { suche: "Ausweichen" }, "wiki Ausweichen"],
])("/%s %o is %s", (command, values, text) => {
  const { commandName, options } = commandOf(command, values as Values);
  expect(textCommand(commandName, options)).toBe(text);
});

describe("answers", () => {
  test.each(["2 Orks", "-1 wegen Regen", "- danach", "+2FP Bonus"])(
    "the comment %s does not change the check",
    async (kommentar) => {
      const { run } = table({ dice: [5] });
      await run("summon");
      const { editReply } = await run("probe", { eigenschaften: "12", modifikator: -1, kommentar });
      const start = `<@42> \u200b${kommentar}\n\`\`\`py\nEEW:     11\n`;
      expect(editReply.mock.lastCall?.[0]).toMatchObject({ content: expect.stringContaining(start) });
    },
  );

  test.each(["3 w6", "3w6"])("/w %s rolls dice", async (wurf) => {
    const { run } = table();
    await run("summon");
    const { editReply } = await run("w", { wurf });
    expect(editReply.mock.lastCall?.[0]).toMatchObject({ content: expect.stringContaining("3d6: [10 + 10 + 10]") });
  });

  test("every choice of /trefferzone is understood", async () => {
    const { run } = table();
    await run("summon");
    for (const art of ["Humanoid", "Kreatur"]) {
      for (const größe of ["klein", "mittel", "groß", "riesig"]) {
        const { editReply } = await run("trefferzone", { art, größe });
        const expected = art === "Humanoid" && größe === "riesig" ? "keine Trefferzonen" : `(${größe}): `;
        expect(editReply.mock.lastCall?.[0]).toMatchObject({ content: expect.stringContaining(expected) });
      }
    }
  });

  test("a failure gets an answer", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { run, dispatcher } = table();
    await run("summon");
    dispatcher.context.store.listNotes = () => Promise.reject(new Error("database down"));
    expect((await run("notiz liste")).editReply).toHaveBeenCalledWith(FAILED);
    error.mockRestore();
  });

  test("FP modifiers count and a cumulative check is rolled", async () => {
    const { run } = table();
    await run("summon");
    const check = await run("probe", { eigenschaften: "12,12,12", fw: 4, modifikator: -1, "fp-modifikator": 2 });
    expect(check.editReply.mock.lastCall?.[0]).toMatchObject({ content: expect.stringContaining("= 6 FP") });
    const options = { versuche: 2, zeit: 30, einheit: "Min", eigenschaften: "12,12,12", fw: 2, kommentar: "Wildnisleben" };
    const { editReply } = await run("sammelprobe", options);
    expect(editReply.mock.lastCall?.[0]).toMatchObject({
      content: expect.stringMatching(/^<@42> \u200bWildnisleben\n[\s\S]*Runde +2:/),
    });
  });

  test("a check has buttons that work", async () => {
    const { run, dispatcher, lastChecks, place } = table({ dice: [20, 1, 18] });
    await run("summon");
    const { editReply } = await run("probe", { eigenschaften: "14 14 15", fw: 10, modifikator: -3 });
    expect(editReply.mock.lastCall?.[0]).toMatchObject({ components: [expect.anything()] });
    const showModal = vi.fn();
    const click = { ...place, isButton: () => true, customId: "schips", message: { id: "100" }, showModal };
    await onInteraction(dispatcher, lastChecks, click as unknown as Interaction);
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
  test("offers at most 25 notes with the term in them", async () => {
    const { run, complete } = table();
    await run("summon");
    await run("notiz setzen", { name: "LeP_Al.rik", wert: 30 });
    for (let i = 0; i < 26; i++) await run("notiz setzen", { name: `Gold${i}`, wert: 5 });
    expect(await complete("notiz", "al.RIK")).toEqual(["LeP_Al.rik"]);
    expect(await complete("notiz", "")).toHaveLength(25);
  });

  test("offers wiki titles that fit into a choice, but nothing where the bot was not summoned", async () => {
    const { run, complete } = table({ wiki: { find: async () => [], titles: async () => ["Ausweichen", "x".repeat(101)] } });
    expect(await complete("wiki", "aus")).toEqual([]);
    await run("summon");
    expect(await complete("wiki", "aus")).toEqual(["Ausweichen"]);
  });
});
