// The boundary between discord.js and the Dispatcher, which knows nothing of Discord.

import { type Client, type Message, Team, type User } from "discord.js";
import type { Author, Dispatcher, IncomingMessage, Reply } from "./bot/dispatch.ts";

export const SKULL = "\u{1F480}";

/** str(user) in discord.py: the username, with the discriminator for accounts that still have one. */
export function userTag(user: Pick<User, "username" | "discriminator">): string {
  return user.discriminator && user.discriminator !== "0" ? `${user.username}#${user.discriminator}` : user.username;
}

export function toIncoming(message: Message, selfId: string | undefined): IncomingMessage {
  const author: Author = {
    id: message.author.id,
    tag: userTag(message.author),
    mention: `<@${message.author.id}>`,
    isMember: message.member !== null,
  };
  return {
    content: message.content,
    author,
    channelId: message.channelId,
    serverId: message.guildId,
    fromSelf: message.author.id === selfId,
  };
}

/** Whether the user owns the application, or the team that does. */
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

/** Sends the reply in order; returns whether the bot should shut down. */
export async function deliver(reply: Reply, to: Delivery): Promise<boolean> {
  if (reply.die) await to.react(SKULL);
  for (const text of reply.send) await to.send(text);
  return reply.die === true;
}

export function deliveryFor(message: Message): Delivery {
  return {
    react: (emoji) => message.react(emoji),
    send: async (text) => {
      if (!message.channel.isSendable()) throw new Error(`cannot send in channel ${message.channelId}`);
      return message.channel.send(text);
    },
  };
}

/** Handles a message; failures are logged and the message gets no answer, as in discord.py. */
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
