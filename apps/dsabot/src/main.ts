import { connect, DEFAULT_MIGRATIONS, listenForWebCommands, PgStore, PgWikiSearch, runMigrations } from "@dsabot/db";
import { Client, Events, GatewayIntentBits, Options } from "discord.js";
import { Dispatcher } from "./bot/dispatch.ts";
import { cryptoRng } from "./bot/rng.ts";
import {
  channelSender,
  clearButtons,
  LastChecks,
  NO_MENTIONS,
  onInteraction,
  onMessage,
  toIncoming,
  WebCommands,
} from "./discord.ts";
import { Health } from "./health.ts";
import { COMMANDS, onAutocomplete, onSlashCommand } from "./slash.ts";

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

const token = process.env.DISCORD_TOKEN || fail("DISCORD_TOKEN is not set, see README.md");
const databaseUrl = process.env.DATABASE_URL || fail("DATABASE_URL is not set, see README.md");

const health = new Health();
// A restarted container keeps /tmp, so a file from before the restart could pass the check.
health.setConnected(false);

const { db, pool } = connect(databaseUrl);
await runMigrations(db, process.env.MIGRATIONS_DIR || DEFAULT_MIGRATIONS);

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent],
  allowedMentions: NO_MENTIONS,
  makeCache: Options.cacheWithLimits({
    ...Options.DefaultMakeCacheSettings,
    MessageManager: 0,
    ReactionManager: 0,
    GuildMemberManager: { maxSize: 0, keepOverLimit: (member) => member.id === member.client.user.id },
    UserManager: { maxSize: 0, keepOverLimit: (user) => user.id === user.client.user.id },
    PresenceManager: 0,
    VoiceStateManager: 0,
    GuildEmojiManager: 0,
    GuildStickerManager: 0,
    GuildScheduledEventManager: 0,
  }),
});

const dispatcher = new Dispatcher({
  store: new PgStore(db),
  wiki: new PgWikiSearch(db),
  rng: cryptoRng,
  now: () => new Date(),
});

const lastChecks = new LastChecks(clearButtons(client));
const webCommands = new WebCommands(dispatcher, lastChecks, client);

let stopping = false;
let stopListening = (): void => undefined;
async function shutdown(code = 0): Promise<void> {
  if (stopping) return;
  stopping = true;
  health.stop();
  stopListening();
  await client.destroy();
  await pool.end();
  process.exit(code);
}

client.once(Events.ClientReady, (ready) => {
  console.log(`${ready.user.tag} has connected to Discord!`);
  ready.application.commands.set(COMMANDS).then(
    () => console.log("Registered the slash commands"),
    (error) => console.error("Could not register the slash commands:", error),
  );
});
client.on(Events.ClientReady, () => {
  health.setConnected(true);
  health.startHeartbeat();
});
client.on(Events.ShardResume, () => health.setConnected(true));
client.on(Events.ShardDisconnect, () => health.setConnected(false));
client.on(Events.ShardReconnecting, () => health.setConnected(false));
client.on(Events.MessageCreate, (message) => {
  if (stopping) return;
  void onMessage(
    dispatcher,
    toIncoming(message, client.user?.id),
    channelSender(message.channel, message.author.id, lastChecks),
  );
});
client.on(Events.InteractionCreate, (interaction) => {
  if (stopping) return;
  if (interaction.isChatInputCommand()) void onSlashCommand(dispatcher, lastChecks, interaction);
  else if (interaction.isAutocomplete()) void onAutocomplete(dispatcher, interaction);
  else void onInteraction(dispatcher, lastChecks, interaction);
});

stopListening = await listenForWebCommands(
  pool,
  (command) => {
    if (!stopping && client.isReady()) void webCommands.run(command);
  },
  (error) => {
    console.error("Lost the connection for commands from the helper website:", error);
    void shutdown(1);
  },
);

for (const signal of ["SIGTERM", "SIGINT"] as const) process.once(signal, () => void shutdown());

try {
  await client.login(token);
} catch (error) {
  console.error("Could not connect to Discord:", error);
  await shutdown(1);
}
