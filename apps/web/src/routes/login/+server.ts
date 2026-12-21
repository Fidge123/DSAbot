import { redirect } from "@sveltejs/kit";
import { authorizeUrl } from "../../lib/server/discord.ts";
import { COOKIE_OPTIONS } from "../../lib/server/env.ts";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = ({ cookies, url }) => {
  const state = crypto.randomUUID();
  cookies.set("oauth_state", state, { ...COOKIE_OPTIONS, maxAge: 600 });
  redirect(303, authorizeUrl(new URL("/auth/callback", url).href, state));
};
