import type { Store, WebCommand } from "@dsabot/db";
import { MemoryStore } from "@dsabot/db/memory";
import type { CheckState } from "@dsabot/rules";
import {
  type BaseMessageOptions,
  type Client,
  DiscordAPIError,
  type Interaction,
  MessageFlags,
  PermissionFlagsBits,
  PermissionsBitField,
} from "discord.js";
import { describe, expect, test, vi } from "vitest";
import { NOT_UNDERSTOOD } from "../src/bot/dispatch.ts";
import { NO_CHECK } from "../src/bot/handlers/checks.ts";
import {
  FAILED,
  LastChecks,
  NOT_SUMMONED,
  NOT_YOUR_CHECK,
  onInteraction,
  onMessage,
  userTag,
  webCommands,
} from "../src/discord.ts";
import { testDispatcher } from "./dispatcher.ts";

const user = { id: "42", username: "alrik", discriminator: "0" };

function channel(store: Store, edit = vi.fn()) {
  let id = 0;
  const send = vi.fn(async (_message: BaseMessageOptions) => ({ id: String(++id) }));
  const client = { user: { id: "7" }, channels: { fetch: async () => ({ isTextBased: () => true, messages: { edit } }) } };
  const lastChecks = new LastChecks(client as unknown as Client, store);
  const message = (content: string, fields = {}) =>
    ({
      content,
      author: user,
      webhookId: null,
      channelId: "4711",
      guildId: "1",
      client,
      channel: { send },
      ...fields,
    }) as unknown as Parameters<typeof onMessage>[2];
  return { send, edit, lastChecks, message };
}

describe("userTag", () => {
  test("is the username for migrated accounts", () => {
    expect(userTag({ username: "alrik", discriminator: "0" })).toBe("alrik");
  });
  test("keeps a discriminator like discord.py", () => {
    expect(userTag({ username: "Alrik", discriminator: "4711" })).toBe("Alrik#4711");
  });
});

describe("onMessage", () => {
  test("splits long answers, pings only the author and puts the buttons under the last message", async () => {
    const dispatcher = await testDispatcher();
    dispatcher.handle = async () => ({ send: ["@everyone\n".repeat(300), "b"], actions: [{ kind: "force" }] });
    const { send, lastChecks, message } = channel(dispatcher.context.store);
    await onMessage(dispatcher, lastChecks, message("d20"));
    const messages = send.mock.calls.map(([message]) => message);
    expect(messages.map(({ components }) => components?.length)).toEqual([0, 0, 1]);
    expect(messages[2]?.content).toBe("b");
    for (const { allowedMentions } of messages) expect(allowedMentions).toEqual({ users: ["42"] });
  });

  test("answers neither the bot itself nor the rolls of webhooks", async () => {
    const dispatcher = await testDispatcher();
    const { send, lastChecks, message } = channel(dispatcher.context.store);
    await onMessage(dispatcher, lastChecks, message("d20", { author: { ...user, id: "7" } }));
    await onMessage(dispatcher, lastChecks, message("d20", { webhookId: "9" }));
    expect(send).not.toHaveBeenCalled();
    await onMessage(dispatcher, lastChecks, message("d20"));
    expect(send).toHaveBeenCalledOnce();
  });

  test.each([
    ["Administrator", "<@42> Gold war 5 und wurde nun gelöscht."],
    ["SendMessages", "<@42> Nur <@7> und Admins können Gold ändern."],
  ] as const)("a member with the permission %s deletes the note of another: %s", async (permission, answer) => {
    const dispatcher = await testDispatcher();
    const { store } = dispatcher.context;
    const note = { server: "1", value: 5n, changedAt: new Date(), changedBy: "rondra", ownerName: "rondra" };
    await store.putNote({ ...note, key: "Gold", owner: "7", isPrivate: false });
    dispatcher.handle = (_content, origin) => dispatcher.run({ kind: "deleteNote", name: "Gold", owner: "7" }, origin);
    const { send, lastChecks, message } = channel(store);
    const guild = { members: { fetch: async () => ({ permissions: new PermissionsBitField(permission) }) } };
    await onMessage(dispatcher, lastChecks, message("", { guild }));
    expect(send.mock.lastCall?.[0].content).toBe(answer);
  });

  test("text about a private note is refused without its value", async () => {
    const dispatcher = await testDispatcher();
    const { store } = dispatcher.context;
    const note = { server: "1", value: 5n, changedAt: new Date(), changedBy: "alrik", ownerName: "alrik" };
    await store.putNote({ ...note, key: "Gold", owner: "42", isPrivate: true });
    const { send, lastChecks, message } = channel(store);
    for (const content of ["note:Gold->1", "note Gold"]) await onMessage(dispatcher, lastChecks, message(content));
    expect(send.mock.calls.map(([{ content }]) => content)).toEqual([
      expect.stringContaining("Private Notizen gehen nur mit /notiz"),
      "<@42> Es gibt keine Notiz mit Gold im Namen.",
    ]);
  });

  test("logs failures and stays up", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const dispatcher = await testDispatcher();
    dispatcher.handle = () => Promise.reject(new Error("boom"));
    const { lastChecks, message } = channel(dispatcher.context.store);
    await onMessage(dispatcher, lastChecks, message("d20"));
    expect(error).toHaveBeenCalledOnce();
    error.mockRestore();
  });
});

describe("LastChecks", () => {
  const routine: CheckState = {
    kind: "SkillCheck",
    attributes: [14, 14, 14],
    modifier: 0,
    comment: "",
    sr: 10,
    modifierFP: 0,
    forced: false,
    dice: { rolls: [10, 10, 10], confirmation: undefined },
  };
  async function storeWithCheck() {
    const store = new MemoryStore();
    await store.putLastCheck("42", routine);
    return store;
  }

  test("clears the buttons of the previous check and finds only the last one's, also after a restart", async () => {
    const store = await storeWithCheck();
    const { edit, lastChecks } = channel(store);
    await lastChecks.replace("42", { channelId: "4711", messageId: "1" });
    await lastChecks.replace("42", null);
    await lastChecks.replace("42", { channelId: "4711", messageId: "3" });
    expect(edit.mock.calls).toEqual([["1", { components: [] }]]);
    const restarted = channel(store).lastChecks;
    expect(await restarted.action("42", "1", "force")).toBeUndefined();
    expect(await restarted.action("7", "3", "force")).toBeUndefined();
    expect(await restarted.action("42", "3", "force")).toEqual({ kind: "force" });
  });

  test("ignores a deleted message", async () => {
    const unknown = new DiscordAPIError({ code: 10008, message: "Unknown Message" }, 10008, 404, "PATCH", "/", {});
    const { edit, lastChecks } = channel(await storeWithCheck(), vi.fn().mockRejectedValue(unknown));
    await lastChecks.replace("42", { channelId: "4711", messageId: "1" });
    await expect(lastChecks.replace("42", { channelId: "4711", messageId: "2" })).resolves.toBeUndefined();
    expect(edit).toHaveBeenCalledOnce();
  });
});

describe("onInteraction", () => {
  async function table() {
    const dice = [5, 18, 16, 20, 1, 18, 3, 15];
    const dispatcher = await testDispatcher({ rng: { int: () => dice.shift() ?? 10 } });
    const { send, edit, lastChecks, message } = channel(dispatcher.context.store);
    const say = (content: string) => onMessage(dispatcher, lastChecks, message(content));
    const click = async (customId: string, userId: string, messageId: string, selected?: string[]) => {
      const interaction = {
        isButton: () => selected === undefined,
        isModalSubmit: () => selected !== undefined,
        isFromMessage: () => true,
        customId,
        user: { ...user, id: userId },
        message: { id: messageId },
        channelId: "4711",
        guildId: "1",
        fields: { getStringSelectValues: () => selected },
        reply: vi.fn(),
        deferred: false,
        deferUpdate: vi.fn(async () => {
          interaction.deferred = true;
        }),
        followUp: vi.fn(send),
        showModal: vi.fn(),
      };
      await onInteraction(dispatcher, lastChecks, interaction as unknown as Interaction);
      return interaction;
    };
    return { say, click, send, edit, store: dispatcher.context.store };
  }

  test("forces the roller's routine check and offers Schips when it fails", async () => {
    const { say, click, send, edit } = await table();
    await say("14 14 15 @ 17 -2");
    expect(send.mock.lastCall?.[0].components).toHaveLength(1);
    const interaction = await click("force", "42", "1");
    expect(interaction.deferUpdate).toHaveBeenCalledOnce();
    expect(send.mock.lastCall?.[0].content).toContain("Würfel:    5  18  16");
    expect(edit).toHaveBeenCalledWith("1", { components: [] });
  });

  test("opens the Schips form and rerolls the selected dice", async () => {
    const { say, click, send } = await table();
    await say("schips = 3");
    await say("14 14 15 @ 10-1-2");
    expect((await click("schips", "42", "2")).showModal).toHaveBeenCalledOnce();
    await click("schips", "42", "2", ["0", "2"]);
    expect(send.mock.lastCall?.[0].content).toContain("Würfel:   20  18   1");
  });

  test.each([
    ["someone else's check", "7", "1"],
    ["an older check", "42", "1"],
  ])("refuses a click on %s", async (_name, userId, messageId) => {
    const { say, click, send } = await table();
    await say("14 14 15 @ 17 -2");
    await say("14 14 15 @ 17 -2");
    const sent = send.mock.calls.length;
    const interaction = await click("force", userId, messageId);
    expect(interaction.reply).toHaveBeenCalledWith({ content: NOT_YOUR_CHECK, flags: MessageFlags.Ephemeral });
    expect(send).toHaveBeenCalledTimes(sent);
  });

  test("says why a click has no result", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { say, click, store } = await table();
    await say("14 14 15 @ 17 -2");
    await store.removeChannel("4711");
    const left = await click("force", "42", "1");
    expect(left.followUp).toHaveBeenCalledWith({ content: NOT_SUMMONED, flags: MessageFlags.Ephemeral });
    store.isPermitted = () => Promise.reject(new Error("database down"));
    const failed = await click("force", "42", "1");
    expect(failed.followUp).toHaveBeenCalledWith({ content: FAILED, flags: MessageFlags.Ephemeral });
    error.mockRestore();
  });
});

describe("webCommands", () => {
  const roll = { name: "w", options: { wurf: "1d6" }, text: "/w wurf:1d6" };
  async function run({
    command = roll as Pick<WebCommand, "name" | "options" | "text">,
    missing = 0n,
    voice = false,
    timedOut = false,
    pending = false,
    thread = false,
    times = 1,
  }) {
    const send = vi.fn(async (_options: { content: string }) => ({ id: "1" }));
    const fetchMember = vi.fn(async () => ({ user, pending, isCommunicationDisabled: () => timedOut }));
    const channel = {
      id: "4711",
      isTextBased: () => true,
      isDMBased: () => false,
      isThread: () => thread,
      isVoiceBased: () => voice,
      guildId: "1",
      guild: { members: { fetch: fetchMember } },
      permissionsFor: () => ({ has: (required: bigint[]) => !required.includes(missing) }),
      send,
    };
    const client = { channels: { fetch: async () => channel } } as unknown as Client;
    const dispatcher = await testDispatcher();
    const onWebCommand = webCommands(dispatcher, new LastChecks(client, dispatcher.context.store), client);
    for (let i = 0; i < times; i++) await onWebCommand({ userId: "42", channelId: "4711", ...command });
    return { send, fetchMember };
  }

  test("quotes the command above the answer", async () => {
    expect((await run({})).send.mock.lastCall?.[0].content).toBe("> /w wurf:1d6\n<@42> \n1d6: [10]\nErgebnis: **10**");
  });

  test("does not quote a command about a private note", async () => {
    const options = { name: "Geheim", wert: 77, art: "Privat" };
    const { send } = await run({ command: { name: "notiz setzen", options, text: "/notiz setzen name:Geheim wert:77" } });
    expect(send.mock.lastCall?.[0].content).toMatch(/^<@42> Private Notizen/);
  });

  test.each([
    [{ name: "retry", options: {}, text: "/retry" }, NO_CHECK],
    [{ name: "talent", options: { eigenschaften: "12,,12", fw: 3 }, text: "/talent" }, NOT_UNDERSTOOD],
  ])("says why there is no result of %o", async (command, reason) => {
    expect((await run({ command })).send.mock.lastCall?.[0].content).toBe(`> ${command.text}\n<@42> ${reason}`);
  });

  test.each([
    ["users who may not see the channel", { missing: PermissionFlagsBits.ViewChannel }],
    ["users who may not write in the channel", { missing: PermissionFlagsBits.SendMessages }],
    ["users locked out of a voice channel", { missing: PermissionFlagsBits.Connect, voice: true }],
    ["timed-out users", { timedOut: true }],
    ["users who have not accepted the server's rules", { pending: true }],
    ["threads", { thread: true }],
  ])("ignores %s", async (_name, options) => {
    expect((await run(options)).send).not.toHaveBeenCalled();
  });

  test("ignores commands sent too quickly before asking Discord for the member", async () => {
    const { send, fetchMember } = await run({ times: 2 });
    expect(send).toHaveBeenCalledOnce();
    expect(fetchMember).toHaveBeenCalledOnce();
  });
});
