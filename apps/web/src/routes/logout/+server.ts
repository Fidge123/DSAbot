import { deleteSession } from "@dsabot/db";
import { redirect } from "@sveltejs/kit";
import { COOKIE_OPTIONS, database, SESSION_COOKIE } from "../../lib/server/env.ts";
import type { RequestHandler } from "./$types";

export const POST: RequestHandler = async ({ cookies, locals }) => {
  if (locals.session) await deleteSession(database(), locals.session.id);
  cookies.delete(SESSION_COOKIE, COOKIE_OPTIONS);
  redirect(303, "/");
};
