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
  type User,
} from "discord.js";
import type { Command } from "./bot/command.ts";
import type { Dispatcher } from "./bot/dispatch.ts";
import { fromOptions } from "./bot/fromOptions.ts";
import { splitMessage } from "./bot/messages.ts";
import type { Action, Answer, Author, IncomingMessage, Origin } from "./bot/types.ts";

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

type Post = (message: BaseMessageOptions) => Promise<{ id: string }>;

/** The buttons for a new check come with its last message. */
async function deliver(
  { send, actions }: Answer,
  { author, channelId }: Origin,
  lastChecks: LastChecks,
  post: Post,
): Promise<void> {
  const texts = send.flatMap(splitMessage);
  for (const [i, content] of texts.entries()) {
    const last = i === texts.length - 1 ? actions : undefined;
    const sent = await post({ content, allowedMentions: { users: [author.id] }, components: buttons(last ?? []) });
    if (last) await lastChecks.replace(author.id, { channelId, messageId: sent.id, actions: last });
  }
}

export async function onMessage(
  dispatcher: Dispatcher,
  lastChecks: LastChecks,
  message: IncomingMessage,
  post: Post,
): Promise<void> {
  try {
    await deliver(await dispatcher.handle(message), message, lastChecks, post);
  } catch (error) {
    console.error(`Ignoring exception for message ${JSON.stringify(message.content)}:`, error);
  }
}

/** Answers an interaction with a command; false if the bot does not listen. */
export async function runFor(
  dispatcher: Dispatcher,
  lastChecks: LastChecks,
  { user, channelId, guildId }: { user: User; channelId: string; guildId: string | null },
  command: Command | null,
  post: Post,
): Promise<boolean> {
  const origin = { author: authorOf(user), channelId, serverId: guildId };
  const answer = await dispatcher.run(command, origin);
  await deliver(answer, origin, lastChecks, post);
  return answer.send.length > 0;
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
    const answered = await runFor(dispatcher, lastChecks, interaction, command, (message) => interaction.followUp(message));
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
      const channel = await this.client.channels.fetch(channelId);
      if (!channel?.isTextBased() || channel.isDMBased() || channel.isThread()) return;
      if (this.isTooFast(`${userId} ${channelId}`, channel.rateLimitPerUser ?? 0)) return;
      const member = await channel.guild.members.fetch(userId);
      const required = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages];
      if (channel.isVoiceBased()) required.push(PermissionFlagsBits.Connect);
      if (!channel.permissionsFor(member).has(required)) return;
      if (member.pending || member.isCommunicationDisabled()) return;
      const origin = { author: authorOf(member.user), channelId, serverId: channel.guildId };
      const answer = await this.dispatcher.run(fromOptions({ name, options }), origin);
      const send = answer.send.map((message, i) => (i === 0 ? `> ${text}\n${message}` : message));
      await deliver({ ...answer, send }, origin, this.lastChecks, (message) => channel.send(message));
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
