import { connect, type Database } from "@dsabot/db";

export const SESSION_COOKIE = "session";
export const STATE_COOKIE = "oauth_state";

export function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set, see README.md`);
  return value;
}

let db: Database | undefined;
export const database = (): Database => (db ??= connect(required("DATABASE_URL")).db);
