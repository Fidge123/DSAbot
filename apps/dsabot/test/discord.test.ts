import { MemoryStore } from "@dsabot/db/memory";
import {
  type Client,
  DiscordAPIError,
  type Interaction,
  type Message,
  MessageFlags,
  PermissionFlagsBits,
  type TextBasedChannel,
} from "discord.js";
import { describe, expect, test, vi } from "vitest";
import { Dispatcher } from "../src/bot/dispatch.ts";
import {
  channelSender,
  deliver,
  FAILED,
  LastChecks,
  NOT_SUMMONED,
  NOT_YOUR_CHECK,
  onInteraction,
  onMessage,
  type Posted,
  toIncoming,
  userTag,
  WebCommands,
} from "../src/discord.ts";

function dispatcherWith(int: () => number): Dispatcher {
  const store = new MemoryStore();
  void store.addChannel({ id: "4711", server: "1", addedAt: new Date(), addedBy: "alrik" });
  return new Dispatcher({ store, wiki: null, rng: { int }, now: () => new Date() });
}

describe("userTag", () => {
  test("is the username for migrated accounts", () => {
    expect(userTag({ username: "alrik", discriminator: "0" })).toBe("alrik");
  });
  test("keeps a discriminator like discord.py", () => {
    expect(userTag({ username: "Alrik", discriminator: "4711" })).toBe("Alrik#4711");
  });
});

test("toIncoming maps a guild message", () => {
  const message = {
    content: "d20",
    author: { id: "42", username: "alrik", discriminator: "0" },
    member: null,
    webhookId: null,
    channelId: "4711",
    guildId: "1",
  } as unknown as Message;
  expect(toIncoming(message, "42")).toEqual({
    content: "d20",
    author: { id: "42", tag: "alrik", mention: "<@42>", isMember: true },
    channelId: "4711",
    serverId: "1",
    fromSelf: true,
  });
  expect(toIncoming({ ...message, webhookId: "9", guildId: null } as unknown as Message, "7")).toMatchObject({
    author: { isMember: false },
    serverId: null,
    fromSelf: false,
  });
});

describe("channelSender", () => {
  test("only pings the author", async () => {
    const send = vi.fn(async () => undefined);
    const channel = { id: "4711", isSendable: () => true, send } as unknown as TextBasedChannel;
    await channelSender(channel, "42", new LastChecks(vi.fn()))("<@42> <@&7> @everyone <@99>");
    expect(send).toHaveBeenCalledWith({
      content: "<@42> <@&7> @everyone <@99>",
      allowedMentions: { users: ["42"] },
      components: [],
    });
  });

  test("refuses channels it cannot send in", async () => {
    const channel = { id: "4711", isSendable: () => false } as unknown as TextBasedChannel;
    await expect(channelSender(channel, "42", new LastChecks(vi.fn()))("x")).rejects.toThrow("cannot send in channel 4711");
  });
});

describe("deliver", () => {
  test("splits a reply longer than 2000 characters", async () => {
    const send = vi.fn(async (_text: string) => undefined);
    const rounds = Array.from({ length: 40 }, (_, i) => `Runde ${i + 1}: ${"x".repeat(80)}`).join("\n");
    await deliver({ send: [`<@1> Sammelprobe\n\`\`\`py\n${rounds}\n\`\`\``, "b"] }, send);
    const texts = send.mock.calls.map(([text]) => text);
    expect(texts).toHaveLength(3);
    expect(texts[1]?.startsWith("```py\nRunde ")).toBe(true);
    expect(texts[2]).toBe("b");
  });

  test("gives the actions to the last message only", async () => {
    const send = vi.fn(async () => undefined);
    await deliver({ send: ["a", "b"], actions: [{ kind: "force" }] }, send);
    expect(send.mock.calls).toEqual([
      ["a", undefined],
      ["b", [{ kind: "force" }]],
    ]);
  });
});

test("onMessage logs failures and stays up", async () => {
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  const failing = dispatcherWith(() => 1);
  failing.handle = async () => {
    throw new Error("boom");
  };
  const author = { id: "42", tag: "alrik", mention: "<@42>", isMember: true };
  await onMessage(failing, { content: "d20", author, channelId: "4711", serverId: "1", fromSelf: false }, vi.fn());
  expect(error).toHaveBeenCalledOnce();
  error.mockRestore();
});

describe("LastChecks", () => {
  const posted = (messageId: string, actions: Posted["actions"] = [{ kind: "force" }]) => ({
    channelId: "4711",
    messageId,
    actions,
  });

  test("clears the buttons of the previous check and finds only the last one's", async () => {
    const clear = vi.fn(async () => undefined);
    const checks = new LastChecks(clear);
    await checks.replace("42", posted("1"));
    await checks.replace("42", posted("2", []));
    await checks.replace("42", posted("3"));
    expect(clear.mock.calls).toEqual([[posted("1")]]);
    expect(checks.action("42", "1", "force")).toBeUndefined();
    expect(checks.action("7", "3", "force")).toBeUndefined();
    expect(checks.action("42", "3", "force")).toEqual({ kind: "force" });
  });

  test("ignores a deleted message", async () => {
    const unknown = new DiscordAPIError({ code: 10008, message: "Unknown Message" }, 10008, 404, "PATCH", "/", {});
    const checks = new LastChecks(async () => Promise.reject(unknown));
    await checks.replace("42", posted("1"));
    await expect(checks.replace("42", posted("2"))).resolves.toBeUndefined();
  });
});

describe("onInteraction", () => {
  async function table() {
    const dice = [5, 18, 16, 20, 1, 18, 3, 15];
    const dispatcher = dispatcherWith(() => dice.shift() ?? 10);
    let id = 0;
    const send = vi.fn(async (_options: { content: string; components: unknown[] }) => ({ id: String(++id) }));
    const channel = { id: "4711", isSendable: () => true, send };
    const clear = vi.fn(async (_posted: Posted) => undefined);
    const lastChecks = new LastChecks(clear);
    const say = (content: string) => {
      const incoming = { content, author, channelId: "4711", serverId: "1", fromSelf: false };
      return onMessage(dispatcher, incoming, channelSender(channel as unknown as TextBasedChannel, "42", lastChecks));
    };
    const click = async (customId: string, userId: string, messageId: string, selected?: string[]) => {
      const interaction = {
        isButton: () => selected === undefined,
        isModalSubmit: () => selected !== undefined,
        isFromMessage: () => true,
        customId,
        user: { id: userId, username: "alrik", discriminator: "0" },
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
    return { say, click, send, clear, store: dispatcher.context.store };
  }
  const author = { id: "42", tag: "alrik", mention: "<@42>", isMember: true };

  test("forces the roller's routine check and offers Schips when it fails", async () => {
    const { say, click, send, clear } = await table();
    await say("14 14 15 @ 17 -2");
    expect(send.mock.lastCall?.[0].components).toHaveLength(1);
    const interaction = await click("force", "42", "1");
    expect(interaction.deferUpdate).toHaveBeenCalledOnce();
    expect(send.mock.lastCall?.[0].content).toContain("Würfel:    5  18  16");
    expect(clear).toHaveBeenCalledWith(expect.objectContaining({ messageId: "1" }));
  });

  test("opens the Schips form and rerolls the selected dice", async () => {
    const { say, click, send } = await table();
    await say("note schips_alrik = 3");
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

describe("WebCommands", () => {
  async function run({ missing = 0n, voice = false, timedOut = false, pending = false, thread = false, times = 1 }) {
    const command = { name: "w", options: { wurf: "1d6" }, text: "/w wurf:1d6" };
    const send = vi.fn(async (_options: { content: string }) => ({ id: "1" }));
    const member = {
      user: { id: "42", username: "alrik", discriminator: "0" },
      pending,
      isCommunicationDisabled: () => timedOut,
    };
    const fetchMember = vi.fn(async () => member);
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
    const commands = new WebCommands(
      dispatcherWith(() => 4),
      new LastChecks(vi.fn()),
      client,
    );
    for (let i = 0; i < times; i++) await commands.run({ userId: "42", channelId: "4711", ...command });
    return { send, fetchMember };
  }

  test("quotes the command above the answer", async () => {
    expect((await run({})).send.mock.lastCall?.[0].content).toBe("> /w wurf:1d6\n<@42> \n1d6: [4]\nErgebnis: **4**");
  });

  test.each([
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
