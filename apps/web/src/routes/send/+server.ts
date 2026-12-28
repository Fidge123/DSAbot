import { sendWebCommand } from "@dsabot/db";
import { error } from "@sveltejs/kit";
import { channelsOf } from "../../lib/server/channels.ts";
import { database } from "../../lib/server/env.ts";
import type { RequestHandler } from "./$types";

export const POST: RequestHandler = async ({ locals: { session }, request }) => {
  if (!session) error(401, "Nicht angemeldet");
  const { channelId, content } = await request.json();
  if (typeof content !== "string" || !content || content.length > 500 || content.includes("\n"))
    error(400, "Ungültiger Befehl");
  if (!(await channelsOf(session)).some(({ id }) => id === channelId)) error(403, "Kanal nicht erlaubt");
  await sendWebCommand(database(), { userId: session.userId, channelId, content });
  return new Response(null, { status: 204 });
};
