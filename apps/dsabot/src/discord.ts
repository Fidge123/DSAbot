import type { WebCommand } from "@dsabot/db";
import {
  ActionRowBuilder,
  type BaseMessageOptions,
  ButtonBuilder,
  ButtonStyle,
  type Client,
  DiscordAPIError,
  type Interaction,
  LabelBuilder,
  type Message,
  MessageFlags,
  type MessageMentionOptions,
  ModalBuilder,
  PermissionFlagsBits,
  RESTJSONErrorCodes,
  StringSelectMenuBuilder,
  type TextBasedChannel,
  type User,
} from "discord.js";
import type { Command } from "./bot/command.ts";
import type { Dispatcher } from "./bot/dispatch.ts";
import { fromOptions } from "./bot/fromOptions.ts";
import { splitMessage } from "./bot/messages.ts";
import type { Action, Answer, Author, IncomingMessage } from "./bot/types.ts";

export const NO_MENTIONS: MessageMentionOptions = { parse: [] };

export const NOT_SUMMONED = "Ich höre in diesem Kanal nicht zu. Ein Admin kann mich mit /summon rufen.";
export const FAILED = "Da ist etwas schiefgegangen.";
export const NOT_YOUR_CHECK = "Du kannst nur die Knöpfe unter deiner letzten Probe benutzen.";

const MIN_WEB_INTERVAL_MS = 2000;

const LABELS = { force: "Force", schips: "Schips" } as const;

export function userTag(user: Pick<User, "username" | "discriminator">): string {
  return user.discriminator && user.discriminator !== "0" ? `${user.username}#${user.discriminator}` : user.username;
}

function authorOf(user: User): Author {
  return { id: user.id, tag: userTag(user), mention: `<@${user.id}>`, isMember: true };
}

export function toIncoming(message: Message, selfId: string | undefined): IncomingMessage {
  return {
    content: message.content,
    // message.member comes from the member cache, which main.ts keeps empty.
    author: { ...authorOf(message.author), isMember: message.webhookId === null },
    channelId: message.channelId,
    serverId: message.guildId,
    fromSelf: message.author.id === selfId,
  };
}

export interface Posted {
  channelId: string;
  messageId: string;
  actions: readonly Action[];
}

/** The message with each user's last check, whose buttons alone work. */
export class LastChecks {
  private readonly posted = new Map<string, Posted>();
  private readonly clearButtons: (posted: Posted) => Promise<unknown>;

  constructor(clearButtons: (posted: Posted) => Promise<unknown>) {
    this.clearButtons = clearButtons;
  }

  async replace(userId: string, posted: Posted): Promise<void> {
    const previous = this.posted.get(userId);
    this.posted.set(userId, posted);
    if (!previous?.actions.length) return;
    try {
      await this.clearButtons(previous);
    } catch (error) {
      if (!(error instanceof DiscordAPIError && error.code === RESTJSONErrorCodes.UnknownMessage)) throw error;
    }
  }

  action(userId: string, messageId: string, kind: string): Action | undefined {
    const posted = this.posted.get(userId);
    return posted?.messageId === messageId ? posted.actions.find((action) => action.kind === kind) : undefined;
  }
}

export function clearButtons(client: Client): (posted: Posted) => Promise<unknown> {
  return async ({ channelId, messageId }) => {
    const channel = await client.channels.fetch(channelId);
    if (channel?.isTextBased()) await channel.messages.edit(messageId, { components: [] });
  };
}

function buttons(actions: readonly Action[]): ActionRowBuilder<ButtonBuilder>[] {
  if (actions.length === 0) return [];
  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    actions.map(({ kind }) => new ButtonBuilder().setCustomId(kind).setLabel(LABELS[kind]).setStyle(ButtonStyle.Secondary)),
  );
  return [row];
}

function schipsModal({ rolls, failed }: Extract<Action, { kind: "schips" }>): ModalBuilder {
  const dice = new StringSelectMenuBuilder()
    .setCustomId("dice")
    .setMinValues(1)
    .setMaxValues(rolls.length)
    .addOptions(
      rolls.map((roll, i) => ({ label: `Würfel ${i + 1}: ${roll}`, value: String(i), default: failed.includes(i) })),
    );
  return new ModalBuilder()
    .setCustomId("schips")
    .setTitle("Schips einsetzen")
    .addLabelComponents(new LabelBuilder().setLabel("Welche Würfel neu würfeln?").setStringSelectMenuComponent(dice));
}

/** Actions are given for a new check, and only with its last message. */
export type Send = (text: string, actions?: readonly Action[]) => Promise<unknown>;

export async function deliver(reply: Answer, send: Send): Promise<void> {
  const texts = reply.send.flatMap(splitMessage);
  for (const [i, text] of texts.entries()) await send(text, i === texts.length - 1 ? reply.actions : undefined);
}

type Post = (message: BaseMessageOptions) => Promise<{ id: string }>;

function sender(channelId: string, authorId: string, lastChecks: LastChecks, post: Post): Send {
  return async (text, actions) => {
    const sent = await post({
      content: text,
      allowedMentions: { users: [authorId] },
      components: buttons(actions ?? []),
    });
    if (actions) await lastChecks.replace(authorId, { channelId, messageId: sent.id, actions });
  };
}

export function channelSender(channel: TextBasedChannel, authorId: string, lastChecks: LastChecks): Send {
  return sender(channel.id, authorId, lastChecks, async (message) => {
    if (!channel.isSendable()) throw new Error(`cannot send in channel ${channel.id}`);
    return channel.send(message);
  });
}

export async function onMessage(dispatcher: Dispatcher, message: IncomingMessage, send: Send): Promise<void> {
  try {
    await deliver(await dispatcher.handle(message), send);
  } catch (error) {
    console.error(`Ignoring exception for message ${JSON.stringify(message.content)}:`, error);
  }
}

/** Runs a user's command with the quote above the first answer; false if there is no answer. */
export async function runFor(
  { user, channelId, guildId }: { user: User; channelId: string; guildId: string | null },
  command: Command,
  dispatcher: Dispatcher,
  lastChecks: LastChecks,
  post: Post,
  quote = "",
): Promise<boolean> {
  const answer = await dispatcher.run(command, { author: authorOf(user), channelId, serverId: guildId });
  const send = answer.send.map((text, i) => (i === 0 ? quote + text : text));
  await deliver({ ...answer, send }, sender(channelId, user.id, lastChecks, post));
  return send.length > 0;
}

/** A click on a button, or the Schips form sent, does what its command does. */
export async function onInteraction(dispatcher: Dispatcher, lastChecks: LastChecks, interaction: Interaction): Promise<void> {
  if (!interaction.isButton() && !(interaction.isModalSubmit() && interaction.isFromMessage())) return;
  try {
    const action = lastChecks.action(interaction.user.id, interaction.message.id, interaction.customId);
    if (!action) {
      await interaction.reply({ content: NOT_YOUR_CHECK, flags: MessageFlags.Ephemeral });
      return;
    }
    if (action.kind === "schips" && interaction.isButton()) {
      await interaction.showModal(schipsModal(action));
      return;
    }
    await interaction.deferUpdate();
    const command: Command =
      action.kind === "schips" && interaction.isModalSubmit()
        ? { kind: "schips", reroll: interaction.fields.getStringSelectValues("dice").map(Number) }
        : { kind: "force" };
    const answered = await runFor(interaction, command, dispatcher, lastChecks, (message) => interaction.followUp(message));
    if (!answered) await interaction.followUp({ content: NOT_SUMMONED, flags: MessageFlags.Ephemeral });
  } catch (error) {
    console.error(`Ignoring exception for interaction ${interaction.customId}:`, error);
    if (interaction.deferred && !interaction.replied) {
      await interaction.followUp({ content: FAILED, flags: MessageFlags.Ephemeral }).catch(() => undefined);
    }
  }
}

/** Runs commands from the helper website, limited to what their user may do in the channel. */
export class WebCommands {
  private readonly dispatcher: Dispatcher;
  private readonly lastChecks: LastChecks;
  private readonly client: Client;
  private readonly lastSent = new Map<string, number>();

  constructor(dispatcher: Dispatcher, lastChecks: LastChecks, client: Client) {
    this.dispatcher = dispatcher;
    this.lastChecks = lastChecks;
    this.client = client;
  }

  async run({ userId, channelId, name, options, text }: WebCommand): Promise<void> {
    try {
      const command = fromOptions(name, options);
      if (!command) return;
      const channel = await this.client.channels.fetch(channelId);
      if (!channel?.isTextBased() || channel.isDMBased() || channel.isThread()) return;
      if (this.isTooFast(`${userId} ${channelId}`, channel.rateLimitPerUser ?? 0)) return;
      const member = await channel.guild.members.fetch(userId);
      const required = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages];
      if (channel.isVoiceBased()) required.push(PermissionFlagsBits.Connect);
      if (!channel.permissionsFor(member).has(required)) return;
      if (member.pending || member.isCommunicationDisabled()) return;
      const origin = { user: member.user, channelId, guildId: channel.guildId };
      const post = (message: BaseMessageOptions) => channel.send(message);
      await runFor(origin, command, this.dispatcher, this.lastChecks, post, `> ${text}\n`);
    } catch (error) {
      console.error(`Ignoring exception for web command ${JSON.stringify(text)}:`, error);
    }
  }

  private isTooFast(key: string, slowmodeSeconds: number): boolean {
    const now = Date.now();
    if (now - (this.lastSent.get(key) ?? 0) < Math.max(MIN_WEB_INTERVAL_MS, slowmodeSeconds * 1000)) return true;
    this.lastSent.set(key, now);
    return false;
  }
}
