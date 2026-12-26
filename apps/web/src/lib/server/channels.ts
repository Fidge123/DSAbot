import { permittedChannels, type WebSession } from "@dsabot/db";
import { discord } from "./discord.ts";
import { database, required } from "./env.ts";

type Names = [id: string, name: string][];

const CACHE_MS = 60_000;
const cache = new Map<string, { names: Promise<Names>; until: number }>();

/** The channels the user can send to. Discord does not list threads here, so they are left out. */
export async function channelsOf({ servers }: WebSession): Promise<{ id: string; label: string }[]> {
  const permitted = await permittedChannels(
    database(),
    servers.map(({ id }) => id),
  );
  const lists = await Promise.all([...new Set(permitted.map(({ server }) => server))].map(channelNames));
  const names = new Map(lists.flat());
  const serverNames = new Map(servers.map(({ id, name }) => [id, name]));
  return permitted
    .filter(({ id }) => names.has(id))
    .map(({ id, server }) => ({ id, label: `${serverNames.get(server)} #${names.get(id)}` }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

function channelNames(server: string): Promise<Names> {
  const cached = cache.get(server);
  if (cached && cached.until > Date.now()) return cached.names;
  const names = fetchNames(server);
  cache.set(server, { names, until: Date.now() + CACHE_MS });
  return names;
}

async function fetchNames(server: string): Promise<Names> {
  try {
    const channels = await discord<{ id: string; name: string }[]>(
      `/guilds/${server}/channels`,
      `Bot ${required("DISCORD_TOKEN")}`,
    );
    return channels.map(({ id, name }) => [id, name]);
  } catch (error) {
    const botLeft = error instanceof Error && (error.cause === 403 || error.cause === 404);
    if (botLeft) return [];
    throw error;
  }
}
