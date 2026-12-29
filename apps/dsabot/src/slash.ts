import type { SlashCommand } from "@dsabot/db";
import {
  type AutocompleteInteraction,
  type ChatInputCommandInteraction,
  InteractionContextType,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
  SlashCommandIntegerOption,
  SlashCommandStringOption,
  SlashCommandSubcommandBuilder,
} from "discord.js";
import type { Dispatcher } from "./bot/dispatch.ts";
import { CATEGORIES, fromOptions, noteName, SIZES } from "./bot/fromOptions.ts";
import { FAILED, type LastChecks, NOT_SUMMONED, runFor, userTag } from "./discord.ts";

export const NO_ACCESS = "Ich brauche in diesem Kanal erst das Recht, Nachrichten zu lesen und zu schreiben.";

const MAX_CHOICES = 25;
const MAX_CHOICE_LENGTH = 100;

function command(name: string, description: string): SlashCommandBuilder {
  return new SlashCommandBuilder().setName(name).setDescription(description).setContexts(InteractionContextType.Guild);
}

function subcommand(name: string, description: string): SlashCommandSubcommandBuilder {
  return new SlashCommandSubcommandBuilder().setName(name).setDescription(description);
}

function text(name: string, description: string, required = true): SlashCommandStringOption {
  return new SlashCommandStringOption().setName(name).setDescription(description).setRequired(required);
}

function integer(name: string, description: string, required = true): SlashCommandIntegerOption {
  return new SlashCommandIntegerOption().setName(name).setDescription(description).setRequired(required);
}

function choice(name: string, description: string, values: string[]): SlashCommandStringOption {
  return text(name, description).addChoices(values.map((value) => ({ name: value, value })));
}

const note = text("name", "Name der Notiz").setAutocomplete(true).setMaxLength(MAX_CHOICE_LENGTH);
const noteValue = integer("wert", "Zahl");
const attributes = text("eigenschaften", "Eigenschaftswerte, z.B. 12,12,14");
const modifier = integer("modifikator", "Erleichterung oder Erschwernis, z.B. -1", false);
const skillPoints = integer("fp-modifikator", "Zusätzliche oder weniger FP, nur mit Fertigkeitswert", false);
const comment = text("kommentar", "Text über dem Ergebnis", false);

export const COMMANDS = [
  command("help", "Den Würfelhelfer verlinken"),
  command("summon", "Den Bot in diesen Kanal rufen").setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  command("begone", "Den Bot aus diesem Kanal schicken").setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  command("w", "Würfeln").addStringOption(text("wurf", "Würfel und Rechnung, z.B. 3w6+3 Axt")),
  command("probe", "Eine Probe würfeln")
    .addStringOption(attributes)
    .addIntegerOption(integer("fw", "Fertigkeitswert, für Proben auf drei Eigenschaften", false).setMinValue(0))
    .addIntegerOption(modifier)
    .addIntegerOption(skillPoints)
    .addStringOption(comment)
    .addBooleanOption((option) =>
      option.setName("erzwingen").setDescription("Auch eine Routineprobe auswürfeln, nur mit Fertigkeitswert"),
    ),
  command("sammelprobe", "Eine Sammelprobe würfeln")
    .addIntegerOption(integer("versuche", "Anzahl der Versuche").setMinValue(1))
    .addIntegerOption(integer("zeit", "Dauer eines Versuchs, z.B. 30").setMinValue(1))
    .addStringOption(text("einheit", "Einheit der Dauer, z.B. Min"))
    .addStringOption(attributes)
    .addIntegerOption(integer("fw", "Fertigkeitswert").setMinValue(0))
    .addIntegerOption(modifier)
    .addIntegerOption(skillPoints)
    .addStringOption(comment),
  command("schips", "Würfel deiner letzten Probe mit einem Schip neu würfeln").addStringOption(
    text("würfel", "Je Würfel r für neu würfeln oder k für behalten, z.B. rkr"),
  ),
  command("begabung", "Einen Würfel deiner letzten Probe neu würfeln, das bessere Ergebnis zählt").addIntegerOption(
    integer("würfel", "Der wievielte Würfel").setMinValue(1).setMaxValue(3),
  ),
  command("unfähig", "Den besten Würfel deiner letzten Probe neu würfeln"),
  command("retry", "Deine letzte Probe mit -1 wiederholen"),
  command("repeat", "Deine letzte Probe unverändert wiederholen"),
  command("trefferzone", "Eine Trefferzone auswürfeln")
    .addStringOption(choice("art", "Art des Ziels", Object.keys(CATEGORIES)))
    .addStringOption(choice("größe", "Größe des Ziels", Object.keys(SIZES))),
  command("notiz", "Notizen lesen und ändern")
    .addSubcommand(subcommand("liste", "Alle Notizen zeigen"))
    .addSubcommand(subcommand("zeigen", "Eine Notiz zeigen").addStringOption(note))
    .addSubcommand(
      subcommand("setzen", "Eine Notiz anlegen oder überschreiben").addStringOption(note).addIntegerOption(noteValue),
    )
    .addSubcommand(
      subcommand("ändern", "Zum Wert einer Notiz addieren, z.B. -2").addStringOption(note).addIntegerOption(noteValue),
    )
    .addSubcommand(subcommand("löschen", "Eine Notiz löschen").addStringOption(note)),
  command("stats", "Die Würfelstatistik des Servers zeigen"),
  command("wiki", "Im Regelwiki suchen").addStringOption(text("suche", "Titel oder Suchbegriff").setAutocomplete(true)),
];

function slashCommand({ commandName, options }: ChatInputCommandInteraction): SlashCommand {
  const subcommand = options.getSubcommand(false);
  const given = subcommand ? (options.data[0]?.options ?? []) : options.data;
  return {
    name: subcommand ? `${commandName} ${subcommand}` : commandName,
    options: Object.fromEntries(given.map(({ name, value }) => [name, value])),
  };
}

export async function onSlashCommand(
  dispatcher: Dispatcher,
  lastChecks: LastChecks,
  interaction: ChatInputCommandInteraction,
): Promise<void> {
  const { commandName, channelId, guildId, user } = interaction;
  const { store, now } = dispatcher.context;
  try {
    if (!guildId) return;
    const listening = await store.isPermitted(channelId);
    if (commandName === "summon") {
      const send = interaction.channel?.isThread() ? "SendMessagesInThreads" : "SendMessages";
      if (!interaction.appPermissions.has(["ViewChannel", send])) {
        await interaction.reply({ content: NO_ACCESS, flags: MessageFlags.Ephemeral });
        return;
      }
      if (!listening) await store.addChannel({ id: channelId, server: guildId, addedAt: now(), addedBy: userTag(user) });
      await interaction.reply(listening ? "I am already listening" : "I'm listening for rolls here!");
      return;
    }
    if (!listening) {
      await interaction.reply({ content: NOT_SUMMONED, flags: MessageFlags.Ephemeral });
      return;
    }
    if (commandName === "begone") {
      await store.removeChannel(channelId);
      await interaction.reply("I have left");
      return;
    }
    await interaction.deferReply();
    const command = fromOptions(slashCommand(interaction));
    const answered = await runFor(dispatcher, lastChecks, interaction, command, (message) =>
      interaction.replied ? interaction.followUp(message) : interaction.editReply(message),
    );
    if (!answered) await interaction.editReply(NOT_SUMMONED);
  } catch (error) {
    console.error(`Ignoring exception for command ${commandName}:`, error);
    if (interaction.deferred && !interaction.replied) await interaction.editReply(FAILED).catch(() => undefined);
  }
}

export async function onAutocomplete({ context }: Dispatcher, interaction: AutocompleteInteraction): Promise<void> {
  const { commandName, channelId, guildId } = interaction;
  try {
    const focused = interaction.options.getFocused();
    let names: string[] = [];
    if (guildId && (await context.store.isPermitted(channelId))) {
      if (commandName === "wiki") {
        names = (await context.wiki?.titles(focused)) ?? [];
      } else {
        const term = noteName(focused).toLowerCase();
        const notes = await context.store.listNotes(guildId);
        const newestFirst = notes.map(({ key }) => key).reverse();
        names = newestFirst.filter((key) => key.toLowerCase().includes(term));
      }
    }
    const choices = names.filter((name) => name.length <= MAX_CHOICE_LENGTH).slice(0, MAX_CHOICES);
    await interaction.respond(choices.map((name) => ({ name, value: name })));
  } catch (error) {
    console.error(`Ignoring exception for the choices of command ${commandName}:`, error);
  }
}
