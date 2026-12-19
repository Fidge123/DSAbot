import { MemoryStore } from "@dsabot/db/memory";
import type { Message } from "discord.js";
import { describe, expect, test, vi } from "vitest";
import { Dispatcher } from "../src/bot/dispatch.ts";
import { type Delivery, deliver, deliveryFor, onMessage, SKULL, toIncoming, userTag } from "../src/discord.ts";

function recorder(): Delivery & { calls: string[] } {
  const calls: string[] = [];
  return {
    calls,
    react: async (emoji) => calls.push(`react ${emoji}`),
    send: async (text) => calls.push(`send ${text}`),
  };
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
    await deliveryFor(message).send("<@42> <@&7> @everyone <@99>");
    expect(send).toHaveBeenCalledWith({
      content: "<@42> <@&7> @everyone <@99>",
      allowedMentions: { users: ["42"] },
    });
  });

  test("refuses channels it cannot send in", async () => {
    const message = { author: { id: "42" }, channelId: "4711", channel: { isSendable: () => false } } as unknown as Message;
    await expect(deliveryFor(message).send("x")).rejects.toThrow("cannot send in channel 4711");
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
  const dispatcher = (isOwner: boolean) => {
    const store = new MemoryStore();
    void store.addChannel({ id: "4711", server: "1", addedAt: new Date(), addedBy: "alrik" });
    return new Dispatcher({
      store,
      wiki: null,
      rng: { int: () => 1 },
      now: () => new Date(),
      isOwner: async () => isOwner,
    });
  };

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
