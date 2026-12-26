import { deleteWebSession } from "@dsabot/db";
import { redirect } from "@sveltejs/kit";
import { database, SESSION_COOKIE } from "../../lib/server/env.ts";
import type { RequestHandler } from "./$types";

export const POST: RequestHandler = async ({ cookies, locals: { session } }) => {
  if (session) await deleteWebSession(database(), session.id);
  cookies.delete(SESSION_COOKIE);
  redirect(303, "/");
};
