import type { SlashCommand } from "@dsabot/db";
import {
  type AutocompleteInteraction,
  type BaseMessageOptions,
  type ChatInputCommandInteraction,
  type Client,
  type Interaction,
  MessageFlags,
  PermissionFlagsBits,
  PermissionsBitField,
} from "discord.js";
import { describe, expect, test, vi } from "vitest";
import { NOT_UNDERSTOOD } from "../src/bot/dispatch.ts";
import { fromOptions } from "../src/bot/fromOptions.ts";
import { NO_CHECK } from "../src/bot/handlers/checks.ts";
import type { DispatchContext } from "../src/bot/types.ts";
import { FAILED, LastChecks, NOT_SUMMONED, onInteraction } from "../src/discord.ts";
import { commands, NO_ACCESS, onAutocomplete, onSlashCommand } from "../src/slash.ts";
import { NO_WIKI, testDispatcher } from "./dispatcher.ts";

type Values = Record<string, string | number | boolean>;

interface Definition {
  name: string;
  options?: Definition[];
  choices?: { value: string }[];
}

const COMMANDS = commands("Phex");
const DEFINITIONS = COMMANDS.map((command) => command.toJSON() as Definition);

/** "notiz setzen" is the subcommand setzen of /notiz. Like Discord, it takes only defined commands and options. */
function commandOf(command: string, values: Values) {
  const [commandName = "", subcommand = null] = command.split(" ");
  let definition = DEFINITIONS.find(({ name }) => name === commandName);
  if (subcommand) definition = definition?.options?.find(({ name }) => name === subcommand);
  if (!definition) throw new Error(`/${command} is not defined`);
  const names = definition.options?.map(({ name }) => name);
  const given = Object.entries(values).map(([name, value]) => {
    if (!names?.includes(name)) throw new Error(`/${command} has no option ${name}`);
    return { name, value };
  });
  const data = subcommand ? [{ name: subcommand, options: given }] : given;
  return { commandName, options: { getSubcommand: () => subcommand, data } };
}

const rolling = (dice: number[]) => ({ rng: { int: () => dice.shift() ?? 10 } });

async function table(context?: Partial<DispatchContext>) {
  const dispatcher = await testDispatcher(context);
  const lastChecks = new LastChecks({ channels: { fetch: async () => null } } as unknown as Client, dispatcher.context.store);
  const place = { channelId: "4711", guildId: "1", user: { id: "42", username: "alrik", discriminator: "0" } };
  const run = async (command: string, values: Values = {}, permissions = PermissionsBitField.All, isThread = false) => {
    const interaction = {
      ...place,
      ...commandOf(command, values),
      channel: { isThread: () => isThread },
      appPermissions: new PermissionsBitField(permissions),
      deferred: false,
      replied: false,
      reply: vi.fn(async (_message: string | BaseMessageOptions) => {
        interaction.replied = true;
        return { id: "100" };
      }),
      deferReply: vi.fn(async () => {
        interaction.deferred = true;
      }),
      editReply: vi.fn(async (_message: string | BaseMessageOptions) => {
        if (!interaction.deferred) throw new Error("not deferred");
        interaction.replied = true;
        return { id: "100" };
      }),
      followUp: vi.fn(async (_message: unknown) => ({ id: "101" })),
    };
    await onSlashCommand(dispatcher, lastChecks, interaction as unknown as ChatInputCommandInteraction);
    return interaction;
  };
  const answer = async (command: string, values?: Values) => {
    const { editReply, reply } = await run(command, values);
    const message = (editReply.mock.lastCall ?? reply.mock.lastCall)?.[0];
    return typeof message === "string" ? message : message?.content;
  };
  const complete = async (command: string, focused: string) => {
    const [commandName, subcommand] = command.split(" ");
    const respond = vi.fn(async (_choices: { name: string; value: string }[]) => undefined);
    const options = { getFocused: () => focused, getSubcommand: () => subcommand };
    const interaction = { ...place, commandName, options, respond, inGuild: () => true };
    await onAutocomplete(dispatcher, interaction as unknown as AutocompleteInteraction);
    return respond.mock.lastCall?.[0];
  };
  return { run, answer, complete, dispatcher, lastChecks, place };
}

test("only admins may use /summon and /begone by default", () => {
  const restricted = COMMANDS.map((command) => command.toJSON()).filter((command) => command.default_member_permissions);
  expect(restricted.map((command) => [command.name, command.default_member_permissions])).toEqual([
    ["summon", String(PermissionFlagsBits.Administrator)],
    ["begone", String(PermissionFlagsBits.Administrator)],
  ]);
});

test("every check but /sammelprobe requires its values and a modifier", () => {
  const required = COMMANDS.map((command) => command.toJSON())
    .filter(({ name, options }) => name !== "sammelprobe" && options?.some((option) => option.name === "modifikator"))
    .map(({ name, options = [] }) => [name, ...options.filter((option) => option.required).map((option) => option.name)]);
  const attributeCheck = ["wert", "modifikator"];
  const skillCheck = ["eigenschaften", "fw", "modifikator"];
  expect(required).toEqual([
    ["talent", ...skillCheck],
    ["zauber", ...skillCheck],
    ["eigenschaft", ...attributeCheck],
    ["at", ...attributeCheck],
    ["fk", ...attributeCheck],
    ["pa", ...attributeCheck],
    ["aw", ...attributeCheck],
  ]);
});

test("the bot answers between /summon and /begone", async () => {
  const { run } = await table();
  const refusal = { content: NOT_SUMMONED, flags: MessageFlags.Ephemeral };
  expect((await run("begone")).reply).toHaveBeenCalledWith("I have left");
  expect((await run("w", { wurf: "1d6" })).reply).toHaveBeenCalledWith(refusal);
  const unseen = await run("summon", {}, PermissionFlagsBits.SendMessages);
  expect(unseen.reply).toHaveBeenCalledWith({ content: NO_ACCESS, flags: MessageFlags.Ephemeral });
  const mute = PermissionsBitField.resolve(["ViewChannel", "SendMessages"]);
  expect((await run("summon", {}, mute, true)).reply).toHaveBeenCalledWith(unseen.reply.mock.lastCall?.[0]);
  expect((await run("summon")).reply).toHaveBeenCalledWith("I'm listening for rolls here!");
  expect((await run("summon")).reply).toHaveBeenCalledWith("I am already listening");
  expect((await run("w", { wurf: "1d6" })).editReply).toHaveBeenCalledOnce();
});

const attribute = { kind: "AttributeCheck", attributes: [12], modifier: 0 };
const skill = {
  kind: "SkillCheck",
  attributes: [12, 12, 14],
  sr: 0,
  modifier: 0,
  modifierFP: 0,
  comment: "",
  forced: false,
};

test.each<[string, SlashCommand["options"], unknown]>([
  ["eigenschaft", { wert: 12, modifikator: -1 }, { kind: "check", spec: { ...attribute, modifier: -1, comment: "" } }],
  [
    "at",
    { wert: 12, modifikator: 0 },
    { kind: "check", spec: { ...attribute, comment: "Attacke", combat: { critical: "attack", botch: "meleeAttack" } } },
  ],
  ["talent", { eigenschaften: "12 / 12;14", fw: 0, modifikator: 0 }, { kind: "check", spec: skill }],
  ["talent", { eigenschaften: "12,12", fw: 4, modifikator: 0 }, null],
  ["talent", { eigenschaften: "12,12,14 -1", fw: 4, modifikator: 0 }, null],
  ["sammelprobe", { eigenschaften: "12,12", fw: 0 }, null],
  ["schips", { würfel: "R k, r" }, { kind: "schips", reroll: [0, 2] }],
  ["schips", { würfel: "1" }, null],
  ["notiz löschen", { name: "id:57" }, { kind: "deleteNote", note: 57 }],
  ["notiz löschen", { name: "Gold" }, { kind: "unpickedNote" }],
  ["notiz setzen", { name: "Gold (Gruppe)", wert: 5 }, { kind: "unpickedNote" }],
  ["notiz ändern", { name: "Gold (privat, alrik)", wert: 5 }, { kind: "unpickedNote" }],
  [
    "notiz setzen",
    { name: "Kasse (Gruppenkasse)", wert: 5 },
    { kind: "setNote", note: "Kasse__Gruppenkasse_", value: 5n, add: false },
  ],
  ["notiz ändern", { name: "id:57", wert: -3 }, { kind: "setNote", note: 57, value: -3n, add: true }],
  ["notiz setzen", { name: " LeP Al.rik", wert: 5 }, { kind: "setNote", note: "LeP_Al.rik", value: 5n, add: false }],
  [
    "notiz setzen",
    { name: "LeP", wert: 5, art: "Privat" },
    { kind: "setNote", note: "LeP", value: 5n, add: false, access: "private" },
  ],
  ["notiz setzen", { name: "LeP", wert: 5, art: "privat?" }, null],
  ["notiz setzen", { name: "x".repeat(101), wert: 5 }, null],
  ["schipsstand zeigen", {}, { kind: "schipsLeft" }],
  ["schipsstand setzen", { wert: 0, spieler: "7" }, { kind: "schipsLeft", player: "7", change: { value: 0, add: false } }],
  ["schipsstand ändern", { wert: -1 }, { kind: "schipsLeft", change: { value: -1, add: true } }],
  ["schipsstand zeigen", { spieler: "alrik" }, null],
  ["notiz setzen", { name: " ", wert: 5 }, null],
])("/%s %o", (name, options, command) => {
  expect(fromOptions({ name, options })).toEqual(command);
});

test("every command is understood", () => {
  const options = { eigenschaften: "12,12,12", würfel: "rrr", größe: "klein", name: "LeP", suche: "LeP" };
  const names = DEFINITIONS.filter(({ name }) => name !== "summon" && name !== "begone").flatMap((command) =>
    ["notiz", "schipsstand"].includes(command.name)
      ? (command.options ?? []).map(({ name }) => `${command.name} ${name}`)
      : command.name,
  );
  for (const name of names) {
    const art = name === "trefferzone" ? "Humanoid" : "Privat";
    expect(fromOptions({ name, options: { ...options, art } }), name).not.toBeNull();
  }
});

describe("answers", () => {
  test("/talent, /zauber and /sammelprobe use all their options", async () => {
    const { answer } = await table();
    const check = { eigenschaften: "14,14,14", fw: 18, modifikator: -1, "fp-modifikator": 2, kommentar: "-1 wegen Regen" };
    expect(await answer("talent", check)).toMatch(/^<@42> -1 wegen Regen\n```py\nRoutineprobe/);
    const rolled = /EEW: +13 +13 +13\n[\s\S]*= 18 FP \+ 2 = 20 FP\n/;
    expect(await answer("talent", { ...check, erzwingen: true })).toMatch(rolled);
    expect(await answer("zauber", check)).toMatch(rolled);
    const cumulative = { ...check, fw: 2, versuche: 2, zeit: 30, einheit: "Min." };
    expect(await answer("sammelprobe", cumulative)).toMatch(/^<@42> -1 wegen Regen\n[\s\S]*2 Runden \(60Min\.\)/);
  });

  test("/w always rolls dice", async () => {
    const { answer } = await table();
    expect(await answer("w", { wurf: "3 w6 Dolch" })).toBe("<@42> Dolch\n3d6: [10 + 10 + 10]\nErgebnis: **30**");
    expect(await answer("w", { wurf: "20" })).toContain("Ergebnis: **20**");
    expect(await answer("w", { wurf: "retry" })).toBe(`<@42> ${NOT_UNDERSTOOD}`);
  });

  test("every choice of /trefferzone is understood", async () => {
    const { answer } = await table();
    const options = DEFINITIONS.find(({ name }) => name === "trefferzone")?.options ?? [];
    const [arten = [], größen = []] = options.map(({ choices = [] }) => choices.map(({ value }) => value));
    expect([arten.length, größen.length]).toEqual([2, 4]);
    for (const art of arten) {
      for (const größe of größen) {
        const expected = art === "Humanoid" && größe === "riesig" ? "keine Trefferzonen" : `(${größe}): `;
        expect(await answer("trefferzone", { art, größe })).toContain(expected);
      }
    }
  });

  test("private notes are shown to their owner alone", async () => {
    const { run } = await table();
    const secret = { flags: MessageFlags.Ephemeral };
    const set = await run("notiz setzen", { name: "Geheimgold", wert: 5, art: "Privat" });
    expect(set.reply).toHaveBeenCalledExactlyOnceWith({ content: "<@42> Geheimgold (privat, alrik) ist jetzt 5.", ...secret });
    await run("notiz setzen", { name: "Gold", wert: 7 });
    const { reply, followUp } = await run("notiz zeigen", { suche: "gold" });
    expect(reply).toHaveBeenCalledOnce();
    expect(reply.mock.lastCall?.[0]).not.toHaveProperty("flags");
    expect(reply.mock.lastCall?.[0]).toMatchObject({ content: expect.not.stringContaining("Geheimgold") });
    expect(followUp).toHaveBeenCalledExactlyOnceWith({ content: expect.stringContaining("Geheimgold"), ...secret });
  });

  test.each([
    ["Administrator", "<@42> Schips übrig: 5"],
    ["SendMessages", "<@42> Nur Admins können Schips ändern."],
  ] as const)("/schipsstand setzen with the permission %s: %s", async (permission, expected) => {
    const { answer, place } = await table();
    Object.assign(place, { memberPermissions: new PermissionsBitField(permission) });
    expect(await answer("schipsstand setzen", { wert: 5 })).toBe(expected);
  });

  test("a failure gets an answer", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { answer, dispatcher } = await table();
    dispatcher.context.store.listNotes = () => Promise.reject(new Error("database down"));
    expect(await answer("notiz zeigen", { suche: "Gold" })).toBe(FAILED);
    error.mockRestore();
  });

  test("a check has buttons that work", async () => {
    const { run, dispatcher, lastChecks, place } = await table(rolling([20, 1, 18]));
    const { editReply } = await run("talent", { eigenschaften: "14 14 15", fw: 10, modifikator: -3 });
    expect(editReply.mock.lastCall?.[0]).toMatchObject({ components: [expect.anything()] });
    const showModal = vi.fn();
    const click = { ...place, isButton: () => true, customId: "schips", message: { id: "100" }, showModal };
    await onInteraction(dispatcher, lastChecks, click as unknown as Interaction);
    expect(showModal).toHaveBeenCalledOnce();
  });

  test("/retry, /begabung and /schips follow up on the last check", async () => {
    const { run, answer } = await table(rolling([20, 1, 18, 19, 9, 16, 3, 12, 7]));
    expect(await answer("retry")).toBe(`<@42> ${NO_CHECK}`);
    await run("talent", { eigenschaften: "14 14 15", fw: 10 });
    expect(await answer("retry")).toMatch(/Würfel: +19 +9 +16\n/);
    expect(await answer("begabung", { würfel: 2 })).toMatch(/Würfel: +19 +3 +16\n/);
    expect(await answer("begabung", { würfel: 2 })).toMatch(/Würfel: +19 +3 +16\n/);
    expect(await answer("schips", { würfel: "kkr" })).toMatch(/Würfel: +19 +3 +7\n/);
  });

  test("a long answer follows up in more messages", async () => {
    const body = ["a".repeat(1500), "b".repeat(1500)].join("\n\n");
    const hit = { title: "Ausweichen", url: "https://wiki/Ausweichen", body, score: 100 };
    const { run } = await table({ wiki: { ...NO_WIKI, find: async () => [hit] } });
    const { editReply, followUp } = await run("wiki", { suche: "Ausweichen" });
    expect(editReply).toHaveBeenCalledOnce();
    expect(followUp).toHaveBeenCalledTimes(2);
  });
});

describe("autocomplete", () => {
  test("offers only notes that the command can show or change", async () => {
    const { complete, dispatcher } = await table();
    const note = { server: "1", value: 5n, changedAt: new Date(), changedBy: "x", ownerName: null, isPrivate: false };
    const { store } = dispatcher.context;
    await store.putNote({ ...note, key: "Gold", owner: null });
    await store.putNote({ ...note, key: "Gold", owner: "42", ownerName: "alrik", isPrivate: true });
    await store.putNote({ ...note, key: "Goldmine", owner: "7", ownerName: "rondra" });
    await store.putNote({ ...note, key: "Geheimgold", owner: "7", ownerName: "rondra", isPrivate: true });
    expect((await complete("notiz zeigen", "gold"))?.map(({ value }) => value)).toEqual(["Gold", "Goldmine"]);
    for (const command of ["notiz setzen", "notiz ändern", "notiz löschen"]) {
      expect(await complete(command, "gold")).toEqual([
        { name: "Gold (privat, alrik)", value: "id:2" },
        { name: "Gold (Gruppe)", value: "id:1" },
      ]);
      expect(await complete(command, "Gold (Gr")).toEqual([{ name: "Gold (Gruppe)", value: "id:1" }]);
    }
  });

  test("offers at most 25 notes, the last changed ones first, but the shortest match first for a term", async () => {
    const { run, complete, dispatcher } = await table();
    let seconds = 0;
    dispatcher.context.now = () => new Date(1000 * seconds++);
    await run("notiz setzen", { name: "LeP_Al.rik", wert: 30 });
    await run("notiz setzen", { name: "Gold", wert: 5 });
    for (let i = 0; i < 26; i++) await run("notiz setzen", { name: `Gold${i}`, wert: 5 });
    expect((await complete("notiz löschen", "gold"))?.[0]?.name).toBe("Gold (Gruppe)");
    await run("notiz setzen", { name: "Gruft", wert: 1 });
    expect(await complete("notiz löschen", "gru")).toMatchObject([{ name: "Gruft (Gruppe)" }]);
    await run("notiz setzen", { name: "x".repeat(100), wert: 1 });
    expect(await complete("notiz löschen", "xx")).toMatchObject([{ name: `${"x".repeat(91)} (Gruppe)` }]);
    expect(await complete("notiz zeigen", "lep al.RIK")).toMatchObject([{ value: "LeP_Al.rik" }]);
    const all = await complete("notiz löschen", "");
    expect(all).toHaveLength(25);
    expect(all?.[2]?.name).toBe("Gold25 (Gruppe)");
  });

  test("offers wiki titles that fit into a choice, but nothing where the bot was not summoned", async () => {
    const { run, complete } = await table({
      wiki: { ...NO_WIKI, titles: async () => ["Ausweichen", "x".repeat(101)] },
    });
    expect(await complete("wiki", "aus")).toEqual([{ name: "Ausweichen", value: "Ausweichen" }]);
    await run("begone");
    expect(await complete("wiki", "aus")).toEqual([]);
  });
});
