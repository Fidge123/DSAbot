import { connect, type Database } from "@dsabot/db";

export function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set, see README.md`);
  return value;
}

let db: Database | undefined;

export function database(): Database {
  db ??= connect(required("DATABASE_URL")).db;
  return db;
}

export const SESSION_COOKIE = "session";

export const COOKIE_OPTIONS = { path: "/", httpOnly: true, secure: true, sameSite: "lax" } as const;
