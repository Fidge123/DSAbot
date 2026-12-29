import type { WebCommand } from "@dsabot/db";
import { MemoryStore } from "@dsabot/db/memory";
import {
  type BaseMessageOptions,
  type Client,
  DiscordAPIError,
  type Interaction,
  type Message,
  MessageFlags,
  PermissionFlagsBits,
} from "discord.js";
import { describe, expect, test, vi } from "vitest";
import { Dispatcher, NOT_UNDERSTOOD } from "../src/bot/dispatch.ts";
import { NO_CHECK } from "../src/bot/handlers/checks.ts";
import {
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

const author = { id: "42", tag: "alrik", mention: "<@42>", isMember: true };
const incoming = { content: "d20", author, channelId: "4711", serverId: "1", fromSelf: false };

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

test("onMessage splits long answers, pings only the author and puts the buttons under the last message", async () => {
  const dispatcher = dispatcherWith(() => 1);
  dispatcher.handle = async () => ({ send: ["@everyone\n".repeat(300), "b"], actions: [{ kind: "force" }] });
  const post = vi.fn(async (_message: BaseMessageOptions) => ({ id: "1" }));
  await onMessage(dispatcher, new LastChecks(vi.fn()), incoming, post);
  const messages = post.mock.calls.map(([message]) => message);
  expect(messages.map(({ components }) => components?.length)).toEqual([0, 0, 1]);
  expect(messages[2]?.content).toBe("b");
  for (const { allowedMentions } of messages) expect(allowedMentions).toEqual({ users: ["42"] });
});

test("onMessage logs failures and stays up", async () => {
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  const failing = dispatcherWith(() => 1);
  failing.handle = async () => {
    throw new Error("boom");
  };
  await onMessage(failing, new LastChecks(vi.fn()), incoming, vi.fn());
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
    const send = vi.fn(async (_message: BaseMessageOptions) => ({ id: String(++id) }));
    const clear = vi.fn(async (_posted: Posted) => undefined);
    const lastChecks = new LastChecks(clear);
    const say = (content: string) => onMessage(dispatcher, lastChecks, { ...incoming, content }, send);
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
