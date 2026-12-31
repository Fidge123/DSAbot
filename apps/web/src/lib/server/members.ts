import { type NoteUser, permittedChannels, type WebSession } from "@dsabot/db";
import { askAsBot } from "./discord.ts";
import { database } from "./env.ts";

interface Member {
  user: { username: string };
  roles: string[];
  pending?: boolean;
  communication_disabled_until?: string | null;
}

interface Guild {
  owner_id: string;
  roles: { id: string; permissions: string }[];
}

const ADMINISTRATOR = 8n;

/** The user as Discord knows them now, or null if they may not use the bot on the server. */
export async function memberOf({ userId, servers }: WebSession, server: string): Promise<NoteUser | null> {
  if (!servers.some(({ id }) => id === server)) return null;
  if ((await permittedChannels(database(), [server])).length === 0) return null;
  const [member, guild] = await Promise.all([
    askAsBot<Member>(`/guilds/${server}/members/${userId}`),
    askAsBot<Guild>(`/guilds/${server}`),
  ]);
  if (!member || !guild || member.pending) return null;
  if (new Date(member.communication_disabled_until ?? 0) > new Date()) return null;
  // The role for everyone has the id of the server.
  const roles = guild.roles.filter(({ id }) => id === server || member.roles.includes(id));
  const isAdmin = guild.owner_id === userId || roles.some(({ permissions }) => (BigInt(permissions) & ADMINISTRATOR) !== 0n);
  return { id: userId, tag: member.user.username, isAdmin: async () => isAdmin };
}
