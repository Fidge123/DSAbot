import { type Client, type Message, type MessageMentionOptions, Team, type User } from "discord.js";
import type { Dispatcher } from "./bot/dispatch.ts";
import { splitMessage } from "./bot/messages.ts";
import type { Author, IncomingMessage, Reply } from "./bot/types.ts";

export const SKULL = "\u{1F480}";

export const NO_MENTIONS: MessageMentionOptions = { parse: [] };

export function userTag(user: Pick<User, "username" | "discriminator">): string {
  return user.discriminator && user.discriminator !== "0" ? `${user.username}#${user.discriminator}` : user.username;
}

export function toIncoming(message: Message, selfId: string | undefined): IncomingMessage {
  const author: Author = {
    id: message.author.id,
    tag: userTag(message.author),
    mention: `<@${message.author.id}>`,
    // message.member comes from the member cache, which main.ts keeps empty.
    isMember: message.webhookId === null,
  };
  const selfMention = new RegExp(`^<@!?${selfId}>\\s*`);
  return {
    content: message.content.replace(selfMention, ""),
    addressed: selfMention.test(message.content),
    author,
    channelId: message.channelId,
    serverId: message.guildId,
    fromSelf: message.author.id === selfId,
  };
}

export async function isApplicationOwner(client: Client, userId: string): Promise<boolean> {
  const application = await client.application?.fetch();
  const owner = application?.owner;
  if (!owner) return false;
  return owner instanceof Team ? owner.ownerId === userId : owner.id === userId;
}

export interface Delivery {
  react(emoji: string): Promise<unknown>;
  send(text: string): Promise<unknown>;
}

export async function deliver(reply: Reply, to: Delivery): Promise<boolean> {
  if (reply.die) await to.react(SKULL);
  for (const text of reply.send.flatMap(splitMessage)) await to.send(text);
  return reply.die === true;
}

export function deliveryFor(message: Message): Delivery {
  return {
    react: (emoji) => message.react(emoji),
    send: async (text) => {
      if (!message.channel.isSendable()) throw new Error(`cannot send in channel ${message.channelId}`);
      return message.channel.send({ content: text, allowedMentions: { users: [message.author.id] } });
    },
  };
}

export async function onMessage(
  dispatcher: Dispatcher,
  message: IncomingMessage,
  delivery: Delivery,
  shutdown: () => void,
): Promise<void> {
  try {
    const reply = await dispatcher.handle(message);
    if (await deliver(reply, delivery)) shutdown();
  } catch (error) {
    console.error(`Ignoring exception for message ${JSON.stringify(message.content)}:`, error);
  }
}
