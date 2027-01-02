import { mayChange, maySee, noteName, type SlashCommand } from "@dsabot/db";
import {
  type AutocompleteInteraction,
  type ChatInputCommandInteraction,
  InteractionContextType,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBooleanOption,
  SlashCommandBuilder,
  SlashCommandIntegerOption,
  SlashCommandStringOption,
  SlashCommandSubcommandBuilder,
  SlashCommandUserOption,
} from "discord.js";
import type { Dispatcher } from "./bot/dispatch.ts";
import { noteLabel } from "./bot/format.ts";
import { CATEGORIES, fromOptions, NOTE_ACCESS, SIZES } from "./bot/fromOptions.ts";
import { FAILED, interactionAuthor, type LastChecks, NOT_SUMMONED, runFor, userTag } from "./discord.ts";

export const NO_ACCESS = "Mir fehlt in diesem Kanal das Recht, Nachrichten zu lesen und zu schreiben.";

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

function flag(name: string, description: string): SlashCommandBooleanOption {
  return new SlashCommandBooleanOption().setName(name).setDescription(description);
}

function choice(name: string, description: string, values: string[]): SlashCommandStringOption {
  return text(name, description).addChoices(values.map((value) => ({ name: value, value })));
}

const note = (description: string) => text("name", description).setAutocomplete(true).setMaxLength(MAX_CHOICE_LENGTH);
const access = choice(
  "art",
  "Gruppe: alle ändern; Öffentlich: nur du und Admins ändern; Privat: nur du und Admins sehen",
  Object.keys(NOTE_ACCESS),
).setRequired(false);
const player = new SlashCommandUserOption().setName("spieler").setDescription("Wessen Schips, ohne Angabe deine eigenen");
const attributes = text("eigenschaften", "Eigenschaftswerte, z.B. 12,12,14");
const skillRating = integer("fw", "Fertigkeitswert").setMinValue(0);
const modifier = (required: boolean) =>
  integer("modifikator", "Erleichterung (+) oder Erschwernis (-), z.B. -1 oder 0", required);
const skillPoints = integer(
  "fp-modifikator",
  "Zusätzliche FP bei gelungener Probe, z.B. 1 durch eine Sonderfertigkeit",
  false,
);
const againstRanged = flag("fernkampf", "Gegen einen Fernkampfangriff");
const comment = text("kommentar", "Kommentar, z.B. Klettern", false);

const skillCheck = (name: string, description: string) =>
  command(name, description)
    .addStringOption(attributes)
    .addIntegerOption(skillRating)
    .addIntegerOption(modifier(true))
    .addIntegerOption(skillPoints)
    .addStringOption(comment);

const attributeCheck = (name: string, description: string, value: string) =>
  command(name, description)
    .addIntegerOption(integer("wert", value).setMinValue(0))
    .addIntegerOption(modifier(true))
    .addStringOption(text("kommentar", "Kommentar", false));

export const commands = (botName: string) => [
  command("help", "Zeige den Link zur Würfelhelfer-Website"),
  command("summon", `${botName} in diesem Kanal aktivieren`).setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  command("begone", `${botName} in diesem Kanal deaktivieren`).setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  command("w", "Beliebige Würfel werfen").addStringOption(text("wurf", "z.B. 3w6+3 Axt")),
  skillCheck("talent", "Talentprobe würfeln").addBooleanOption(
    flag("erzwingen", "Auch auswürfeln, wenn eine Routineprobe möglich wäre"),
  ),
  skillCheck("zauber", "Probe auf einen Zauber oder eine Liturgie würfeln"),
  attributeCheck("eigenschaft", "Eigenschaftsprobe würfeln", "Eigenschaftswert"),
  attributeCheck("at", "Attacke würfeln", "Attackewert"),
  attributeCheck("fk", "Fernkampfangriff würfeln", "Fernkampfwert"),
  attributeCheck("pa", "Parade würfeln", "Paradewert")
    .addBooleanOption(flag("schild", "Mit einem Schild"))
    .addBooleanOption(againstRanged),
  attributeCheck("aw", "Ausweichen würfeln", "Ausweichwert").addBooleanOption(againstRanged),
  command("sammelprobe", "Sammelprobe würfeln")
    .addIntegerOption(integer("versuche", "Maximale Anzahl der Versuche").setMinValue(1))
    .addIntegerOption(integer("zeit", "Dauer pro Versuch, z.B. 30").setMinValue(1))
    .addStringOption(text("einheit", "Zeiteinheit, z.B. Min"))
    .addStringOption(attributes)
    .addIntegerOption(skillRating)
    .addIntegerOption(modifier(false))
    .addIntegerOption(skillPoints)
    .addStringOption(comment),
  command("schips", "Würfel deiner letzten Probe mit einem Schip neu würfeln").addStringOption(
    text("würfel", "Pro Würfel r (neu würfeln) oder k (behalten), z.B. rkr"),
  ),
  command("schipsstand", "Übrige Schips anzeigen, als Admin auch ändern")
    .addSubcommand(subcommand("zeigen", "Übrige Schips anzeigen").addUserOption(player))
    .addSubcommand(
      subcommand("setzen", "Für Admins: die Anzahl der Schips setzen")
        .addIntegerOption(integer("wert", "Neue Anzahl").setMinValue(0).setMaxValue(99))
        .addUserOption(player),
    )
    .addSubcommand(
      subcommand("ändern", "Für Admins: Schips geben oder nehmen")
        .addIntegerOption(integer("wert", "Änderung, z.B. 1 oder -1"))
        .addUserOption(player),
    ),
  command("begabung", "Begabung: einen Würfel neu würfeln, das bessere Ergebnis zählt").addIntegerOption(
    integer("würfel", "Welcher Würfel: 1, 2 oder 3").setMinValue(1).setMaxValue(3),
  ),
  command("unfähig", "Unfähig: den besten Würfel neu würfeln"),
  command("retry", "Letzte Probe wiederholen, um 1 erschwert"),
  command("repeat", "Letzte Probe unverändert wiederholen"),
  command("trefferzone", "Trefferzone auswürfeln")
    .addStringOption(choice("art", "Humanoid oder Kreatur", Object.keys(CATEGORIES)))
    .addStringOption(choice("größe", "Größe des Ziels", Object.keys(SIZES))),
  command("notiz", "Notizen lesen und ändern")
    .addSubcommand(
      subcommand("zeigen", "Notizen mit einem Suchbegriff im Namen anzeigen").addStringOption(
        text("suche", "Teil des Namens").setAutocomplete(true).setMaxLength(MAX_CHOICE_LENGTH),
      ),
    )
    .addSubcommand(
      subcommand("setzen", "Eine Notiz anlegen oder überschreiben")
        .addStringOption(note("Name oder einer der Vorschläge"))
        .addIntegerOption(integer("wert", "Neuer Wert"))
        .addStringOption(access),
    )
    .addSubcommand(
      subcommand("ändern", "Den Wert einer Notiz erhöhen oder senken")
        .addStringOption(note("Name oder einer der Vorschläge"))
        .addIntegerOption(integer("wert", "Änderung, z.B. -2"))
        .addStringOption(access),
    )
    .addSubcommand(subcommand("löschen", "Eine Notiz löschen").addStringOption(note("Einer der Vorschläge"))),
  command("stats", "Würfelstatistik des Servers anzeigen"),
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
    // Whether everyone sees the answer is fixed when it is deferred, but only known with the answer to /notiz.
    if (commandName !== "notiz") await interaction.deferReply();
    const command = fromOptions(slashCommand(interaction));
    const answered = await runFor(dispatcher, lastChecks, interaction, command, (message, isWhisper) => {
      if (interaction.deferred && !interaction.replied) return interaction.editReply(message);
      const visible = isWhisper ? { ...message, flags: MessageFlags.Ephemeral as const } : message;
      return interaction.replied ? interaction.followUp(visible) : interaction.reply(visible);
    });
    if (!answered) await (interaction.deferred ? interaction.editReply(NOT_SUMMONED) : interaction.reply(NOT_SUMMONED));
  } catch (error) {
    console.error(`Ignoring exception for command ${commandName}:`, error);
    if (interaction.replied) return;
    const answer = interaction.deferred
      ? interaction.editReply(FAILED)
      : interaction.reply({ content: FAILED, flags: MessageFlags.Ephemeral });
    await answer.catch(() => undefined);
  }
}

/** To search, notes are suggested by name; to change one, by id, as several can have the same name. */
async function noteChoices({ context }: Dispatcher, interaction: AutocompleteInteraction<"cached" | "raw">) {
  const author = interactionAuthor(interaction);
  const isSearch = interaction.options.getSubcommand() === "zeigen";
  const normalized = (text: string) => noteName(text).toLowerCase();
  const term = normalized(interaction.options.getFocused());
  const notes = (await context.store.listNotes(interaction.guildId))
    .filter((note) => (isSearch ? maySee(note, author) : mayChange(note.owner, author)))
    .filter((note) => note.key.toLowerCase().includes(term) || (!isSearch && normalized(noteLabel(note)).startsWith(term)))
    .reverse();
  if (term) notes.sort((a, b) => a.key.length - b.key.length);
  if (isSearch) return [...new Set(notes.map(({ key }) => key))].map(asChoice);
  return notes.map((note) => ({ name: noteLabel(note, MAX_CHOICE_LENGTH), value: `id:${note.id}` }));
}

const asChoice = (name: string) => ({ name, value: name });

export async function onAutocomplete(dispatcher: Dispatcher, interaction: AutocompleteInteraction): Promise<void> {
  const { commandName, channelId } = interaction;
  const { store, wiki } = dispatcher.context;
  try {
    let choices: { name: string; value: string }[] = [];
    if (interaction.inGuild() && (await store.isPermitted(channelId))) {
      choices =
        commandName === "wiki"
          ? (await wiki.titles(interaction.options.getFocused())).map(asChoice)
          : await noteChoices(dispatcher, interaction);
    }
    await interaction.respond(choices.filter(({ value }) => value.length <= MAX_CHOICE_LENGTH).slice(0, MAX_CHOICES));
  } catch (error) {
    console.error(`Ignoring exception for the choices of command ${commandName}:`, error);
  }
}
