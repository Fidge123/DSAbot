import {
  type AutocompleteInteraction,
  type ChatInputCommandInteraction,
  InteractionContextType,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
  type SlashCommandIntegerOption,
  type SlashCommandStringOption,
} from "discord.js";
import type { Dispatcher } from "./bot/dispatch.ts";
import { CATEGORIES, fromOptions, noteName, type Options, SIZES } from "./bot/fromOptions.ts";
import { FAILED, type LastChecks, NOT_SUMMONED, runFor, userTag } from "./discord.ts";

export const NO_ACCESS = "Ich brauche in diesem Kanal erst das Recht, Nachrichten zu lesen und zu schreiben.";
export const NOT_UNDERSTOOD = "Das habe ich nicht verstanden.";
export const NO_CHECK = "Ich finde keine Probe von dir, zu der das passt.";

const MAX_CHOICES = 25;
const MAX_CHOICE_LENGTH = 100;

function command(name: string, description: string): SlashCommandBuilder {
  return new SlashCommandBuilder().setName(name).setDescription(description).setContexts(InteractionContextType.Guild);
}

const text =
  (name: string, description: string, required = true) =>
  (option: SlashCommandStringOption) =>
    option.setName(name).setDescription(description).setRequired(required);

const integer =
  (name: string, description: string, required = true) =>
  (option: SlashCommandIntegerOption) =>
    option.setName(name).setDescription(description).setRequired(required);

const choice = (name: string, description: string, values: string[]) => (option: SlashCommandStringOption) =>
  text(name, description)(option).addChoices(values.map((value) => ({ name: value, value })));

const note = (option: SlashCommandStringOption) =>
  text("name", "Name der Notiz")(option).setAutocomplete(true).setMaxLength(MAX_CHOICE_LENGTH);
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
    .addIntegerOption((option) =>
      integer("fw", "Fertigkeitswert, für Proben auf drei Eigenschaften", false)(option).setMinValue(0),
    )
    .addIntegerOption(modifier)
    .addIntegerOption(skillPoints)
    .addStringOption(comment)
    .addBooleanOption((option) =>
      option.setName("erzwingen").setDescription("Auch eine Routineprobe auswürfeln, nur mit Fertigkeitswert"),
    ),
  command("sammelprobe", "Eine Sammelprobe würfeln")
    .addIntegerOption((option) => integer("versuche", "Anzahl der Versuche")(option).setMinValue(1))
    .addIntegerOption((option) => integer("zeit", "Dauer eines Versuchs, z.B. 30")(option).setMinValue(1))
    .addStringOption(text("einheit", "Einheit der Dauer, z.B. Min"))
    .addStringOption(attributes)
    .addIntegerOption((option) => integer("fw", "Fertigkeitswert")(option).setMinValue(0))
    .addIntegerOption(modifier)
    .addIntegerOption(skillPoints)
    .addStringOption(comment),
  command("schips", "Würfel deiner letzten Probe mit einem Schip neu würfeln").addStringOption(
    text("würfel", "Je Würfel r für neu würfeln oder k für behalten, z.B. rkr"),
  ),
  command("begabung", "Einen Würfel deiner letzten Probe neu würfeln, das bessere Ergebnis zählt").addIntegerOption((option) =>
    integer("würfel", "Der wievielte Würfel")(option).setMinValue(1).setMaxValue(3),
  ),
  command("unfähig", "Den besten Würfel deiner letzten Probe neu würfeln"),
  command("retry", "Deine letzte Probe mit -1 wiederholen"),
  command("repeat", "Deine letzte Probe unverändert wiederholen"),
  command("trefferzone", "Eine Trefferzone auswürfeln")
    .addStringOption(choice("art", "Art des Ziels", Object.keys(CATEGORIES)))
    .addStringOption(choice("größe", "Größe des Ziels", Object.keys(SIZES))),
  command("notiz", "Notizen lesen und ändern")
    .addSubcommand((sub) => sub.setName("liste").setDescription("Alle Notizen zeigen"))
    .addSubcommand((sub) => sub.setName("zeigen").setDescription("Eine Notiz zeigen").addStringOption(note))
    .addSubcommand((sub) =>
      sub
        .setName("setzen")
        .setDescription("Eine Notiz anlegen oder überschreiben")
        .addStringOption(note)
        .addIntegerOption(noteValue),
    )
    .addSubcommand((sub) =>
      sub
        .setName("ändern")
        .setDescription("Zum Wert einer Notiz addieren, z.B. -2")
        .addStringOption(note)
        .addIntegerOption(noteValue),
    )
    .addSubcommand((sub) => sub.setName("löschen").setDescription("Eine Notiz löschen").addStringOption(note)),
  command("stats", "Die Würfelstatistik des Servers zeigen"),
  command("wiki", "Im Regelwiki suchen").addStringOption((option) =>
    text("suche", "Titel oder Suchbegriff")(option).setAutocomplete(true),
  ),
];

/** The name with the subcommand and the options, as fromOptions() takes them. */
function read({ commandName, options }: ChatInputCommandInteraction): [name: string, options: Options] {
  const subcommand = options.getSubcommand(false);
  const given = subcommand ? (options.data[0]?.options ?? []) : options.data;
  return [
    subcommand ? `${commandName} ${subcommand}` : commandName,
    Object.fromEntries(given.map(({ name, value }) => [name, value])),
  ];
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
    const command = fromOptions(...read(interaction));
    const answered =
      command &&
      (await runFor(interaction, command, dispatcher, lastChecks, (message) =>
        interaction.replied ? interaction.followUp(message) : interaction.editReply(message),
      ));
    if (!answered) await interaction.editReply(command && command.kind !== "roll" ? NO_CHECK : NOT_UNDERSTOOD);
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
        names = (await context.wiki?.titles(focused.toLowerCase())) ?? [];
      } else {
        const term = noteName(focused).toLowerCase();
        const notes = await context.store.listNotes(guildId);
        names = notes.map(({ key }) => key).filter((key) => key.toLowerCase().includes(term));
      }
    }
    const choices = names.filter((name) => name.length <= MAX_CHOICE_LENGTH).slice(0, MAX_CHOICES);
    await interaction.respond(choices.map((name) => ({ name, value: name })));
  } catch (error) {
    console.error(`Ignoring exception for the choices of command ${commandName}:`, error);
  }
}
