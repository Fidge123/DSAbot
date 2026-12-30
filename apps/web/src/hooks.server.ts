import { findWebSession } from "@dsabot/db";
import type { Handle } from "@sveltejs/kit/hooks";
import { database, SESSION_COOKIE } from "./lib/server/env.ts";

export const handle: Handle = async ({ event, resolve }) => {
  const token = event.cookies.get(SESSION_COOKIE);
  event.locals.session = token ? await findWebSession(database(), token, new Date()) : null;
  return resolve(event);
};
