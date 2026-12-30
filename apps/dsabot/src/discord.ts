import type { LastCheck, Store, WebCommand } from "@dsabot/db";
import {
  ActionRowBuilder,
  type BaseMessageOptions,
  ButtonBuilder,
  type ButtonInteraction,
  ButtonStyle,
  type ChatInputCommandInteraction,
  type Client,
  DiscordAPIError,
  type Interaction,
  LabelBuilder,
  type Message,
  MessageFlags,
  ModalBuilder,
  type ModalMessageModalSubmitInteraction,
  type OmitPartialGroupDMChannel,
  PermissionFlagsBits,
  type PermissionsBitField,
  RESTJSONErrorCodes,
  StringSelectMenuBuilder,
  type User,
} from "discord.js";
import type { Command } from "./bot/command.ts";
import type { Dispatcher } from "./bot/dispatch.ts";
import { fromOptions } from "./bot/fromOptions.ts";
import { actions } from "./bot/handlers/checks.ts";
import { splitMessage } from "./bot/messages.ts";
import type { Action, Answer, Author, Origin } from "./bot/types.ts";

export const NOT_SUMMONED = "Ich höre in diesem Kanal nicht zu. Ein Admin kann mich mit /summon rufen.";
export const FAILED = "Da ist etwas schiefgegangen.";
export const NOT_YOUR_CHECK = "Du kannst nur die Knöpfe unter deiner letzten Probe benutzen.";

const MIN_WEB_INTERVAL_MS = 2000;

const LABELS = { force: "Force", schips: "Schips" } as const;

export function userTag(user: Pick<User, "username" | "discriminator">): string {
  return user.discriminator && user.discriminator !== "0" ? `${user.username}#${user.discriminator}` : user.username;
}

function isAdministrator(permissions: Readonly<PermissionsBitField> | null | undefined): boolean {
  return permissions?.has(PermissionFlagsBits.Administrator) ?? false;
}

export function interactionAuthor({ user, memberPermissions }: Pick<Interaction, "user" | "memberPermissions">): Author {
  return { ...authorOf(user), isAdmin: async () => isAdministrator(memberPermissions) };
}

function authorOf(user: User): Author {
  return { id: user.id, tag: userTag(user), mention: `<@${user.id}>`, isMember: true };
}

/** The message with each user's last check, whose buttons alone work. */
export class LastChecks {
  private readonly client: Client;
  private readonly store: Store;

  constructor(client: Client, store: Store) {
    this.client = client;
    this.store = store;
  }

  async replace(userId: string, message: LastCheck["message"]): Promise<void> {
    const previous = (await this.store.getLastCheck(userId))?.message;
    await this.store.setLastMessage(userId, message);
    if (!previous) return;
    try {
      const channel = await this.client.channels.fetch(previous.channelId);
      if (channel?.isTextBased()) await channel.messages.edit(previous.messageId, { components: [] });
    } catch (error) {
      if (!(error instanceof DiscordAPIError && error.code === RESTJSONErrorCodes.UnknownMessage)) throw error;
    }
  }

  async action(userId: string, messageId: string, kind: string): Promise<Action | undefined> {
    const last = await this.store.getLastCheck(userId);
    return last?.message?.messageId === messageId ? actions(last.check).find((action) => action.kind === kind) : undefined;
  }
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

type Post = (message: BaseMessageOptions, isWhisper: boolean) => Promise<{ id: string }>;

export function visibleTo(
  isWhisper: boolean,
  message: BaseMessageOptions,
): BaseMessageOptions & { flags?: MessageFlags.Ephemeral } {
  return isWhisper ? { ...message, flags: MessageFlags.Ephemeral } : message;
}

/** The buttons for a new check come with its last message. */
async function deliver(
  { send, whisper = [], actions }: Answer,
  { author, channelId }: Origin,
  lastChecks: LastChecks,
  post: Post,
): Promise<void> {
  const texts = send.flatMap(splitMessage);
  for (const [i, content] of texts.entries()) {
    const last = i === texts.length - 1 ? actions : undefined;
    const sent = await post({ content, allowedMentions: { users: [author.id] }, components: buttons(last ?? []) }, false);
    if (last) await lastChecks.replace(author.id, last.length > 0 ? { channelId, messageId: sent.id } : null);
  }
  for (const content of whisper.flatMap(splitMessage)) await post({ content }, true);
}

export async function onMessage(
  dispatcher: Dispatcher,
  lastChecks: LastChecks,
  message: OmitPartialGroupDMChannel<Message>,
): Promise<void> {
  if (message.author.id === message.client.user.id) return;
  // message.member comes from the member cache, which main.ts keeps empty.
  const isAdmin = async () => isAdministrator((await message.guild?.members.fetch(message.author.id))?.permissions);
  const author = { ...authorOf(message.author), isMember: message.webhookId === null, isAdmin };
  const origin = { author, channelId: message.channelId, serverId: message.guildId };
  try {
    const answer = await dispatcher.handle(message.content, origin);
    await deliver(answer, origin, lastChecks, (part) => message.channel.send(part));
  } catch (error) {
    console.error(`Ignoring exception for message ${JSON.stringify(message.content)}:`, error);
  }
}

/** Answers an interaction with a command; false if the bot does not listen. */
export async function runFor(
  dispatcher: Dispatcher,
  lastChecks: LastChecks,
  interaction: ChatInputCommandInteraction | ButtonInteraction | ModalMessageModalSubmitInteraction,
  command: Command | null,
  post: Post,
): Promise<boolean> {
  const { channelId, guildId } = interaction;
  const origin = { author: interactionAuthor(interaction), channelId, serverId: guildId, canWhisper: true };
  const answer = await dispatcher.run(command, origin);
  await deliver(answer, origin, lastChecks, post);
  return answer.send.length > 0 || (answer.whisper ?? []).length > 0;
}

/** A click on a button, or the Schips form sent, does what its command does. */
export async function onInteraction(dispatcher: Dispatcher, lastChecks: LastChecks, interaction: Interaction): Promise<void> {
  if (!interaction.isButton() && !(interaction.isModalSubmit() && interaction.isFromMessage())) return;
  try {
    const action = await lastChecks.action(interaction.user.id, interaction.message.id, interaction.customId);
    if (!action) {
      await interaction.reply({ content: NOT_YOUR_CHECK, flags: MessageFlags.Ephemeral });
      return;
    }
    if (action.kind === "schips" && interaction.isButton()) {
      await interaction.showModal(schipsModal(action));
      return;
    }
    await interaction.deferUpdate();
    const command: Command = interaction.isModalSubmit()
      ? { kind: "schips", reroll: interaction.fields.getStringSelectValues("dice").map(Number) }
      : { kind: "force" };
    const answered = await runFor(dispatcher, lastChecks, interaction, command, (message, isWhisper) =>
      interaction.followUp(visibleTo(isWhisper, message)),
    );
    if (!answered) await interaction.followUp({ content: NOT_SUMMONED, flags: MessageFlags.Ephemeral });
  } catch (error) {
    console.error(`Ignoring exception for interaction ${interaction.customId}:`, error);
    if (interaction.deferred && !interaction.replied) {
      await interaction.followUp({ content: FAILED, flags: MessageFlags.Ephemeral }).catch(() => undefined);
    }
  }
}

/** Runs commands from the helper website, limited to what their user may do in the channel. */
export function webCommands(dispatcher: Dispatcher, lastChecks: LastChecks, client: Client) {
  const lastSent = new Map<string, number>();

  function isTooFast(key: string, slowmodeSeconds: number): boolean {
    const now = Date.now();
    if (now - (lastSent.get(key) ?? 0) < Math.max(MIN_WEB_INTERVAL_MS, slowmodeSeconds * 1000)) return true;
    lastSent.set(key, now);
    return false;
  }

  return async ({ userId, channelId, name, options, text }: WebCommand): Promise<void> => {
    try {
      const channel = await client.channels.fetch(channelId);
      if (!channel?.isTextBased() || channel.isDMBased() || channel.isThread()) return;
      if (isTooFast(`${userId} ${channelId}`, channel.rateLimitPerUser ?? 0)) return;
      const member = await channel.guild.members.fetch(userId);
      const required = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages];
      if (channel.isVoiceBased()) required.push(PermissionFlagsBits.Connect);
      if (!channel.permissionsFor(member).has(required)) return;
      if (member.pending || member.isCommunicationDisabled()) return;
      const author = { ...authorOf(member.user), isAdmin: async () => isAdministrator(member.permissions) };
      const origin = { author, channelId, serverId: channel.guildId };
      const answer = await dispatcher.run(fromOptions({ name, options }), origin);
      const send = answer.send.map((message, i) => (i === 0 ? `> ${text}\n${message}` : message));
      await deliver({ ...answer, send }, origin, lastChecks, (message) => channel.send(message));
    } catch (error) {
      console.error(`Ignoring exception for web command ${JSON.stringify(text)}:`, error);
    }
  };
}
