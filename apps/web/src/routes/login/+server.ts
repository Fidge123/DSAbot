import { redirect } from "@sveltejs/kit";
import { authorizeUrl } from "../../lib/server/discord.ts";
import { STATE_COOKIE } from "../../lib/server/env.ts";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = ({ cookies, url }) => {
  const state = crypto.randomUUID();
  cookies.set(STATE_COOKIE, state, { maxAge: 600 });
  redirect(303, authorizeUrl(url, state), { external: true });
};
