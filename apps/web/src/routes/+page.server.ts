import { channelsOf } from "../lib/server/channels.ts";
import { avatarUrl } from "../lib/server/discord.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals: { session } }) => {
  if (!session) return { user: null, channels: [] };
  const channels = await channelsOf(session).catch((error) => {
    console.error("Could not load the channels:", error);
    return null;
  });
  return { user: { id: session.userId, name: session.name, avatar: avatarUrl(session) }, channels };
};
