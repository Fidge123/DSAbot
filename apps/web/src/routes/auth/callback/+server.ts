import { randomBytes } from "node:crypto";
import { createSession } from "@dsabot/db";
import { error, redirect } from "@sveltejs/kit";
import { accessToken, currentUser, guilds } from "../../../lib/server/discord.ts";
import { COOKIE_OPTIONS, database, SESSION_COOKIE } from "../../../lib/server/env.ts";
import type { RequestHandler } from "./$types";

const SESSION_DAYS = 30;

export const GET: RequestHandler = async ({ cookies, url }) => {
  const state = cookies.get("oauth_state");
  cookies.delete("oauth_state", COOKIE_OPTIONS);
  const code = url.searchParams.get("code");
  if (!state || state !== url.searchParams.get("state") || !code) error(400, "Anmeldung fehlgeschlagen");

  const token = await accessToken(code, new URL("/auth/callback", url).href);
  const [user, servers] = await Promise.all([currentUser(token), guilds(token)]);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  const id = randomBytes(32).toString("base64url");
  await createSession(
    database(),
    {
      id,
      userId: user.id,
      name: user.global_name ?? user.username,
      avatar: user.avatar,
      servers: servers.map(({ id, name }) => ({ id, name })),
      expiresAt,
    },
    now,
  );
  cookies.set(SESSION_COOKIE, id, { ...COOKIE_OPTIONS, expires: expiresAt });
  redirect(303, "/");
};
