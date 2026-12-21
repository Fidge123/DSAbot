import { permittedChannels } from "@dsabot/db";
import { avatarUrl, channelNames } from "../lib/server/discord.ts";
import { database } from "../lib/server/env.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals: { session } }) => {
  if (!session) return { user: null, channels: [] };
  const servers = new Map(session.servers.map(({ id, name }) => [id, name]));
  const permitted = await permittedChannels(database(), [...servers.keys()]);
  const names = new Map(
    await Promise.all(
      [...new Set(permitted.map(({ server }) => server))].map(
        async (id) => [id, await channelNames(id).catch(() => new Map<string, string>())] as const,
      ),
    ),
  );
  const channels = permitted
    .filter(({ id, server }) => names.get(server)?.has(id))
    .map(({ id, server }) => ({ id, label: `${servers.get(server)} #${names.get(server)?.get(id)}` }))
    .sort((a, b) => a.label.localeCompare(b.label));
  return { user: { name: session.name, avatar: avatarUrl(session) }, channels };
};
