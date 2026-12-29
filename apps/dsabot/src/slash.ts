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
import { type LastChecks, runAs, sender, userTag } from "./discord.ts";

export const NOT_SUMMONED = "Ich höre in diesem Kanal nicht zu. Ein Admin kann mich mit /summon rufen.";
export const NO_ACCESS = "Ich brauche in diesem Kanal erst das Recht, Nachrichten zu lesen und zu schreiben.";
export const NOT_UNDERSTOOD = "Das habe ich nicht verstanden.";
export const NO_CHECK = "Ich finde keine Probe von dir, zu der das passt.";
export const FAILED = "Da ist etwas schiefgegangen.";

const FOLLOW_UPS = ["schips", "begabung", "unfähig", "retry", "repeat"];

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

const noteName = (option: SlashCommandStringOption) => text("name", "Name der Notiz")(option).setAutocomplete(true);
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
    .addStringOption(comment),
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
    .addStringOption(choice("art", "Art des Ziels", ["Humanoid", "Kreatur"]))
    .addStringOption(choice("größe", "Größe des Ziels", ["klein", "mittel", "groß", "riesig"])),
  command("notiz", "Notizen lesen und ändern")
    .addSubcommand((sub) => sub.setName("liste").setDescription("Alle Notizen zeigen"))
    .addSubcommand((sub) => sub.setName("zeigen").setDescription("Eine Notiz zeigen").addStringOption(noteName))
    .addSubcommand((sub) =>
      sub
        .setName("setzen")
        .setDescription("Eine Notiz anlegen oder überschreiben")
        .addStringOption(noteName)
        .addIntegerOption(noteValue),
    )
    .addSubcommand((sub) =>
      sub
        .setName("ändern")
        .setDescription("Zum Wert einer Notiz addieren, z.B. -2")
        .addStringOption(noteName)
        .addIntegerOption(noteValue),
    )
    .addSubcommand((sub) => sub.setName("löschen").setDescription("Eine Notiz löschen").addStringOption(noteName)),
  command("stats", "Die Würfelstatistik des Servers zeigen"),
  command("wiki", "Im Regelwiki suchen").addStringOption((option) =>
    text("suche", "Titel oder Suchbegriff")(option).setAutocomplete(true),
  ),
];

type Options = ChatInputCommandInteraction["options"];

function signed(value: number): string {
  return value < 0 ? `${value}` : `+${value}`;
}

function probe(options: Options): string {
  const attributes = options
    .getString("eigenschaften", true)
    .trim()
    .replace(/[\s,;./|]+/g, ",");
  const skill = options.getInteger("fw");
  if (!(skill === null ? /^\d+(,\d+)*$/ : /^\d+(,\d+){2}$/).test(attributes)) return "";
  const modifier = options.getInteger("modifikator");
  const skillPoints = skill !== null && options.getInteger("fp-modifikator");
  const comment = options.getString("kommentar");
  return [
    attributes,
    skill !== null && `@ ${skill}`,
    modifier && signed(modifier),
    skillPoints && `${signed(skillPoints)}FP`,
    // The zero-width space keeps a comment like "-1 wegen Regen" from being read as a modifier.
    comment && `\u200b${comment}`,
  ]
    .filter(Boolean)
    .join(" ");
}

function schips(options: Options): string {
  const marks = options.getString("würfel", true).toLowerCase().replace(/[\s,]/g, "");
  return /^[rk]+$/.test(marks) ? `schips ${marks}` : "";
}

function notiz(options: Options): string {
  const action = options.getSubcommand();
  if (action === "liste") return "notizen";
  const name = options.getString("name", true).trim().replaceAll(" ", "_");
  if (action === "zeigen") return `notiz ${name}`;
  if (action === "löschen") return `delete notiz ${name}`;
  return `notiz ${name}${action === "setzen" ? "=" : "->"}${options.getInteger("wert", true)}`;
}

/** The text command that does the same, or an empty string for options that make no sense. */
export function textCommand(name: string, options: Options): string {
  switch (name) {
    case "w":
      // The space keeps "3 w6" and "20" from being read as an attribute check.
      return ` ${options.getString("wurf", true)}`;
    case "probe":
      return probe(options);
    case "sammelprobe":
      return `S${options.getInteger("versuche", true)}x${options.getInteger("zeit", true)} ${options.getString("einheit", true).trim()} ${probe(options)}`;
    case "schips":
      return schips(options);
    case "begabung":
      return `begabung ${options.getInteger("würfel", true)}`;
    case "trefferzone":
      return `trefferzone ${options.getString("art", true)} ${options.getString("größe", true)}`;
    case "notiz":
      return notiz(options);
    case "wiki":
      return `wiki ${options.getString("suche", true)}`;
    default:
      return name;
  }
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
      if (!interaction.appPermissions.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages])) {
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
    const send = sender(channelId, user.id, lastChecks, (message) =>
      interaction.replied ? interaction.followUp(message) : interaction.editReply(message),
    );
    const content = textCommand(commandName, interaction.options);
    await runAs(dispatcher, interaction, content, send);
    if (!interaction.replied)
      await interaction.editReply(content && FOLLOW_UPS.includes(commandName) ? NO_CHECK : NOT_UNDERSTOOD);
  } catch (error) {
    console.error(`Ignoring exception for command ${commandName}:`, error);
    if (interaction.deferred && !interaction.replied) await interaction.editReply(FAILED).catch(() => undefined);
  }
}

export async function onAutocomplete({ context }: Dispatcher, interaction: AutocompleteInteraction): Promise<void> {
  const { commandName, channelId, guildId } = interaction;
  try {
    const term = interaction.options.getFocused().toLowerCase();
    let names: string[] = [];
    if (guildId && (await context.store.isPermitted(channelId))) {
      if (commandName === "wiki") {
        names = (await context.wiki?.titles(term)) ?? [];
      } else {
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
