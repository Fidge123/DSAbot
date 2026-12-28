import { findWebSession } from "@dsabot/db";
import type { Handle } from "@sveltejs/kit/hooks";
import { database, SESSION_COOKIE } from "./lib/server/env.ts";

export const handle: Handle = async ({ event, resolve }) => {
  const id = event.cookies.get(SESSION_COOKIE);
  event.locals.session = id ? await findWebSession(database(), id, new Date()) : null;
  return resolve(event);
};
