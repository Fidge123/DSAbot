import { randomBytes } from "node:crypto";
import { createWebSession } from "@dsabot/db";
import { error, redirect } from "@sveltejs/kit";
import { accessToken, requestDiscord } from "../../../lib/server/discord.ts";
import { database, SESSION_COOKIE, STATE_COOKIE } from "../../../lib/server/env.ts";
import type { RequestHandler } from "./$types";

type User = { id: string; username: string; global_name: string | null; avatar: string | null };
type Server = { id: string; name: string };

export const GET: RequestHandler = async ({ cookies, url }) => {
  const state = cookies.get(STATE_COOKIE);
  cookies.delete(STATE_COOKIE);
  if (url.searchParams.get("error") === "access_denied") redirect(303, "/");
  const code = url.searchParams.get("code");
  if (!state || state !== url.searchParams.get("state") || !code) error(400, "Anmeldung fehlgeschlagen");

  const authorization = `Bearer ${await accessToken(code, url)}`;
  const [user, servers] = await Promise.all([
    requestDiscord<User>("/users/@me", authorization),
    requestDiscord<Server[]>("/users/@me/guilds", authorization),
  ]);
  const now = new Date();
  const session = {
    id: randomBytes(32).toString("base64url"),
    userId: user.id,
    name: user.global_name ?? user.username,
    avatar: user.avatar,
    servers: servers.map(({ id, name }) => ({ id, name })),
    expiresAt: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000),
  };
  await createWebSession(database(), session, now);
  cookies.set(SESSION_COOKIE, session.id, { expires: session.expiresAt });
  redirect(303, "/");
};
