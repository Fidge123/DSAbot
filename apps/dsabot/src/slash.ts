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
import { begone, summon } from "./bot/handlers/channel.ts";
import { NOTE_ID } from "./bot/handlers/notes.ts";
import { MAX_NOTE } from "./bot/notes.ts";
import { type LastChecks, runAs, sender, userTag } from "./discord.ts";

export const NOT_SUMMONED = "Ich höre in diesem Kanal nicht zu. Ein Admin kann mich mit /summon rufen.";
export const NOT_UNDERSTOOD = "Das habe ich nicht verstanden.";
export const NO_CHECK = "Ich finde keine Probe von dir, zu der das passt.";

const FOLLOW_UPS = ["schips", "begabung", "unfähig", "retry", "repeat"];

const MAX_CHOICES = 25;
const MAX_CHOICE_LENGTH = 100;

function command(name: string, description: string): SlashCommandBuilder {
  return new SlashCommandBuilder().setName(name).setDescription(description).setContexts(InteractionContextType.Guild);
}

const noteName = (option: SlashCommandStringOption) =>
  option.setName("name").setDescription("Name der Notiz").setRequired(true).setAutocomplete(true);

const noteValue = (option: SlashCommandIntegerOption) =>
  option.setName("wert").setDescription("Zahl").setRequired(true).setMinValue(-Number(MAX_NOTE)).setMaxValue(Number(MAX_NOTE));

const attributes = (option: SlashCommandStringOption) =>
  option.setName("eigenschaften").setDescription("Eigenschaftswerte, z.B. 12,12,14").setRequired(true);

const skill = (option: SlashCommandIntegerOption) =>
  option.setName("fw").setDescription("Fertigkeitswert, für Proben auf drei Eigenschaften").setMinValue(0);

const modifier = (option: SlashCommandIntegerOption) =>
  option.setName("modifikator").setDescription("Erleichterung oder Erschwernis, z.B. -1");

const skillPoints = (option: SlashCommandIntegerOption) =>
  option.setName("fp-modifikator").setDescription("Zusätzliche oder weniger FP, nur mit Fertigkeitswert");

const comment = (option: SlashCommandStringOption) => option.setName("kommentar").setDescription("Text über dem Ergebnis");

export const COMMANDS = [
  command("help", "Den Würfelhelfer verlinken"),
  command("summon", "Den Bot in diesen Kanal rufen").setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  command("begone", "Den Bot aus diesem Kanal schicken").setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  command("w", "Würfeln").addStringOption((option) =>
    option.setName("wurf").setDescription("Würfel und Rechnung, z.B. 3w6+3 Axt").setRequired(true),
  ),
  command("probe", "Eine Probe würfeln")
    .addStringOption(attributes)
    .addIntegerOption(skill)
    .addIntegerOption(modifier)
    .addIntegerOption(skillPoints)
    .addStringOption(comment),
  command("sammelprobe", "Eine Sammelprobe würfeln")
    .addIntegerOption((option) =>
      option.setName("versuche").setDescription("Anzahl der Versuche").setRequired(true).setMinValue(1),
    )
    .addIntegerOption((option) =>
      option.setName("zeit").setDescription("Dauer eines Versuchs, z.B. 30").setRequired(true).setMinValue(1),
    )
    .addStringOption((option) => option.setName("einheit").setDescription("Einheit der Dauer, z.B. Min").setRequired(true))
    .addStringOption(attributes)
    .addIntegerOption((option) => skill(option).setRequired(true))
    .addIntegerOption(modifier)
    .addIntegerOption(skillPoints)
    .addStringOption(comment),
  command("schips", "Würfel deiner letzten Probe mit einem Schip neu würfeln").addStringOption((option) =>
    option.setName("würfel").setDescription("Je Würfel r für neu würfeln oder k für behalten, z.B. rkr").setRequired(true),
  ),
  command("begabung", "Einen Würfel deiner letzten Probe neu würfeln, das bessere Ergebnis zählt").addIntegerOption((option) =>
    option.setName("würfel").setDescription("Der wievielte Würfel").setRequired(true).setMinValue(1).setMaxValue(3),
  ),
  command("unfähig", "Den besten Würfel deiner letzten Probe neu würfeln"),
  command("retry", "Deine letzte Probe mit -1 wiederholen"),
  command("repeat", "Deine letzte Probe unverändert wiederholen"),
  command("trefferzone", "Eine Trefferzone auswürfeln")
    .addStringOption((option) =>
      option
        .setName("art")
        .setDescription("Art des Ziels")
        .setRequired(true)
        .addChoices({ name: "Humanoid", value: "humanoid" }, { name: "Kreatur", value: "kreatur" }),
    )
    .addStringOption((option) =>
      option
        .setName("größe")
        .setDescription("Größe des Ziels")
        .setRequired(true)
        .addChoices(["klein", "mittel", "groß", "riesig"].map((size) => ({ name: size, value: size }))),
    ),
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
    option.setName("suche").setDescription("Titel oder Suchbegriff").setRequired(true).setAutocomplete(true),
  ),
];

type Options = ChatInputCommandInteraction["options"];

function signed(value: number): string {
  return value < 0 ? `${value}` : `+${value}`;
}

function probe(options: Options): string {
  const skill = options.getInteger("fw");
  return [
    options.getString("eigenschaften", true).trim(),
    skill !== null && `@ ${skill}`,
    // Always written, as it keeps a number at the start of the comment from being read as an attribute.
    signed(options.getInteger("modifikator") ?? 0),
    skill !== null && `${signed(options.getInteger("fp-modifikator") ?? 0)}FP`,
    options.getString("kommentar"),
  ]
    .filter(Boolean)
    .join(" ");
}

function notiz(options: Options): string {
  const action = options.getSubcommand();
  if (action === "liste") return "notizen";
  const name = options.getString("name", true).trim().replaceAll(" ", "_");
  if (action === "zeigen") return `notiz ${name}`;
  if (action === "löschen") return `delete notiz ${name}`;
  return `notiz ${name}${action === "setzen" ? "=" : "->"}${options.getInteger("wert", true)}`;
}

/** The text command that does the same. */
export function textCommand(name: string, options: Options): string {
  switch (name) {
    case "w":
      return options.getString("wurf", true);
    case "probe":
      return probe(options);
    case "sammelprobe":
      return `S${options.getInteger("versuche", true)}x${options.getInteger("zeit", true)} ${options.getString("einheit", true).trim()} ${probe(options)}`;
    case "schips":
      return `schips ${options.getString("würfel", true).toLowerCase()}`;
    case "begabung":
      return `begabung ${options.getInteger("würfel", true)}`;
    case "trefferzone":
      return `trefferzone ${options.getString("art", true)} ${options.getString("größe", true)}`;
    case "notiz":
      return notiz(options);
    case "help":
    case "unfähig":
    case "retry":
    case "repeat":
    case "stats":
      return name;
    case "wiki":
      return `wiki ${options.getString("suche", true)}`;
    default:
      throw new Error(`unknown command ${name}`);
  }
}

export async function onSlashCommand(
  dispatcher: Dispatcher,
  lastChecks: LastChecks,
  interaction: ChatInputCommandInteraction,
): Promise<void> {
  const { commandName, channelId, guildId, user } = interaction;
  const { context } = dispatcher;
  try {
    if (!guildId) return;
    if (commandName === "summon") {
      await interaction.reply(await summon({ channelId, server: guildId, userTag: userTag(user) }, context));
      return;
    }
    if (!(await context.store.isPermitted(channelId))) {
      await interaction.reply({ content: NOT_SUMMONED, flags: MessageFlags.Ephemeral });
      return;
    }
    if (commandName === "begone") {
      await interaction.reply(await begone(channelId, context));
      return;
    }
    await interaction.deferReply();
    let answered = false;
    const send = sender(channelId, user.id, lastChecks, (message) => {
      if (answered) return interaction.followUp(message);
      answered = true;
      return interaction.editReply(message);
    });
    await runAs(dispatcher, user, { channelId, serverId: guildId }, textCommand(commandName, interaction.options), send);
    if (!answered) await interaction.editReply(FOLLOW_UPS.includes(commandName) ? NO_CHECK : NOT_UNDERSTOOD);
  } catch (error) {
    console.error(`Ignoring exception for command ${commandName}:`, error);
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
        names = notes.map(({ key }) => key).filter((key) => NOTE_ID.test(key) && key.toLowerCase().includes(term));
      }
    }
    const choices = names.filter((name) => name.length <= MAX_CHOICE_LENGTH).slice(0, MAX_CHOICES);
    await interaction.respond(choices.map((name) => ({ name, value: name })));
  } catch (error) {
    console.error(`Ignoring exception for the choices of command ${commandName}:`, error);
  }
}
