import { MemoryStore } from "@dsabot/db/memory";
import { type Client, DiscordAPIError, type Interaction, type Message, MessageFlags, PermissionFlagsBits } from "discord.js";
import { describe, expect, test, vi } from "vitest";
import { Dispatcher } from "../src/bot/dispatch.ts";
import {
  type Delivery,
  deliver,
  deliveryFor,
  LastChecks,
  NOT_YOUR_CHECK,
  onInteraction,
  onMessage,
  type Posted,
  SKULL,
  schipsCommand,
  toIncoming,
  userTag,
  WebCommands,
} from "../src/discord.ts";

function recorder(): Delivery & { calls: string[] } {
  const calls: string[] = [];
  return {
    calls,
    react: async (emoji) => calls.push(`react ${emoji}`),
    send: async (text) => calls.push(`send ${text}`),
  };
}

function dispatcherWith(int: () => number, isOwner = false): Dispatcher {
  const store = new MemoryStore();
  void store.addChannel({ id: "4711", server: "1", addedAt: new Date(), addedBy: "alrik" });
  return new Dispatcher({ store, wiki: null, rng: { int }, now: () => new Date(), isOwner: async () => isOwner });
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
    addressed: false,
  });
  expect(toIncoming({ ...message, content: "<@!42>  DIE" } as unknown as Message, "42")).toMatchObject({
    content: "DIE",
    addressed: true,
  });
  expect(toIncoming({ ...message, webhookId: "9", guildId: null } as unknown as Message, "7")).toMatchObject({
    author: { isMember: false },
    serverId: null,
    fromSelf: false,
  });
});

describe("deliveryFor", () => {
  test("only pings the author", async () => {
    const send = vi.fn(async () => undefined);
    const message = {
      author: { id: "42" },
      channelId: "4711",
      channel: { isSendable: () => true, send },
    } as unknown as Message;
    await deliveryFor(message, new LastChecks(vi.fn())).send("<@42> <@&7> @everyone <@99>");
    expect(send).toHaveBeenCalledWith({
      content: "<@42> <@&7> @everyone <@99>",
      allowedMentions: { users: ["42"] },
      components: [],
    });
  });

  test("refuses channels it cannot send in", async () => {
    const message = { author: { id: "42" }, channel: { id: "4711", isSendable: () => false } } as unknown as Message;
    await expect(deliveryFor(message, new LastChecks(vi.fn())).send("x")).rejects.toThrow("cannot send in channel 4711");
  });
});

describe("deliver", () => {
  test("sends texts in order", async () => {
    const to = recorder();
    expect(await deliver({ send: ["a", "b"] }, to)).toBe(false);
    expect(to.calls).toEqual(["send a", "send b"]);
  });
  test("splits a reply longer than 2000 characters", async () => {
    const to = recorder();
    const rounds = Array.from({ length: 40 }, (_, i) => `Runde ${i + 1}: ${"x".repeat(80)}`).join("\n");
    await deliver({ send: [`<@1> Sammelprobe\n\`\`\`py\n${rounds}\n\`\`\``, "b"] }, to);
    expect(to.calls).toHaveLength(3);
    expect(to.calls[1]?.startsWith("send ```py\nRunde ")).toBe(true);
    expect(to.calls[2]).toBe("send b");
  });
  test("gives the actions to the last message only", async () => {
    const sent: [string, unknown][] = [];
    const to = { react: vi.fn(), send: async (text: string, actions?: unknown) => sent.push([text, actions]) };
    await deliver({ send: ["a", "b"], actions: [{ kind: "force" }] }, to);
    expect(sent).toEqual([
      ["a", undefined],
      ["b", [{ kind: "force" }]],
    ]);
  });
  test("reacts with a skull before dying", async () => {
    const to = recorder();
    expect(await deliver({ send: ["I shall die."], die: true }, to)).toBe(true);
    expect(to.calls).toEqual([`react ${SKULL}`, "send I shall die."]);
  });
});

describe("onMessage", () => {
  const author = { id: "42", tag: "alrik", mention: "<@42>", isMember: true };
  const message = (content: string) => ({
    content,
    author,
    channelId: "4711",
    serverId: "1",
    fromSelf: false,
    addressed: true,
  });
  const dispatcher = (isOwner: boolean) => dispatcherWith(() => 1, isOwner);

  test("shuts down on the owner's DIE", async () => {
    const shutdown = vi.fn();
    const to = recorder();
    await onMessage(dispatcher(true), message("DIE"), to, shutdown);
    expect(shutdown).toHaveBeenCalledOnce();
    expect(to.calls).toEqual([`react ${SKULL}`, "send I shall die."]);
  });

  test("ignores DIE from anyone else", async () => {
    const shutdown = vi.fn();
    await onMessage(dispatcher(false), message("DIE"), recorder(), shutdown);
    expect(shutdown).not.toHaveBeenCalled();
  });

  test("logs failures and stays up", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const failing = dispatcher(true);
    failing.handle = async () => {
      throw new Error("boom");
    };
    await onMessage(failing, message("d20"), recorder(), vi.fn());
    expect(error).toHaveBeenCalledOnce();
    error.mockRestore();
  });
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

test("schipsCommand rerolls the selected dice", () => {
  expect(schipsCommand(3, ["0", "2"])).toBe("Schips rkr");
  expect(schipsCommand(1, ["0"])).toBe("Schips r");
});

describe("onInteraction", () => {
  async function table() {
    const dice = [5, 18, 16, 20, 1, 18, 3, 15];
    const dispatcher = dispatcherWith(() => dice.shift() ?? 10);
    let id = 0;
    const send = vi.fn(async (_options: { content: string; components: unknown[] }) => ({ id: String(++id) }));
    const channel = { id: "4711", guildId: "1", isDMBased: () => false, isSendable: () => true, send };
    const clear = vi.fn(async (_posted: Posted) => undefined);
    const lastChecks = new LastChecks(clear);
    const say = (content: string) => {
      const message = { author: { id: "42" }, channelId: "4711", channel } as unknown as Message;
      const incoming = { content, author, channelId: "4711", serverId: "1", fromSelf: false, addressed: false };
      return onMessage(dispatcher, incoming, deliveryFor(message, lastChecks), vi.fn());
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
        channel,
        fields: { getStringSelectValues: () => selected },
        reply: vi.fn(),
        deferUpdate: vi.fn(),
        showModal: vi.fn(),
      };
      await onInteraction(dispatcher, lastChecks, interaction as unknown as Interaction);
      return interaction;
    };
    return { say, click, send, clear };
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
});

describe("WebCommands", () => {
  async function run({ missing = 0n, voice = false, timedOut = false, pending = false, thread = false, times = 1 }) {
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
      isSendable: () => true,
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
    for (let i = 0; i < times; i++) await commands.run({ userId: "42", channelId: "4711", content: "1d6" });
    return { send, fetchMember };
  }

  test("quotes the command above the answer", async () => {
    expect((await run({})).send.mock.lastCall?.[0].content).toBe("> 1d6\n<@42> \n1d6: [4]\nErgebnis: **4**");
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
