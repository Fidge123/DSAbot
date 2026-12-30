import { sendWebCommand } from "@dsabot/db";
import { error } from "@sveltejs/kit";
import { slashText } from "../../lib/commands.ts";
import { channelsOf } from "../../lib/server/channels.ts";
import { database } from "../../lib/server/env.ts";
import type { RequestHandler } from "./$types";

export const POST: RequestHandler = async ({ locals: { session }, request }) => {
  if (!session) error(401, "Nicht angemeldet");
  const { channelId, name, options } = await request.json();
  const valid =
    typeof name === "string" &&
    options instanceof Object &&
    Object.values(options).every((value) => ["string", "boolean"].includes(typeof value) || Number.isInteger(value));
  const text = valid ? slashText({ name, options }) : "";
  if (!valid || text.length > 500 || text.includes("\n")) error(400, "Ungültiger Befehl");
  if (!(await channelsOf(session)).some(({ id }) => id === channelId)) error(403, "Kanal nicht erlaubt");
  await sendWebCommand(database(), { userId: session.userId, channelId, name, options, text });
  return new Response(null, { status: 204 });
};
