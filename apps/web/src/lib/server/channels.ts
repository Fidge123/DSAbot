import { permittedChannels, type WebSession } from "@dsabot/db";
import { askAsBot } from "./discord.ts";
import { database } from "./env.ts";

type Names = { id: string; name: string }[];

export interface ChannelChoice {
  id: string;
  label: string;
  server: { id: string; name: string };
}

/**
 * The channels where the bot listens on the user's servers; the bot checks whether the user may write there.
 * Discord does not list threads here, so they are left out.
 */
export async function channelsOf({ servers }: WebSession): Promise<ChannelChoice[]> {
  const permitted = await permittedChannels(
    database(),
    servers.map(({ id }) => id),
  );
  const lists = await Promise.all([...new Set(permitted.map(({ server }) => server))].map(channelNames));
  const names = new Map(lists.flat().map(({ id, name }) => [id, name]));
  const serverNames = new Map(servers.map(({ id, name }) => [id, name]));
  return permitted
    .filter(({ id }) => names.has(id))
    .map(({ id, server }) => {
      const name = serverNames.get(server) ?? "";
      return { id, label: `${name} #${names.get(id)}`, server: { id: server, name } };
    })
    .sort((a, b) => a.label.localeCompare(b.label));
}

async function channelNames(server: string): Promise<Names> {
  return (await askAsBot<Names>(`/guilds/${server}/channels`)) ?? [];
}
