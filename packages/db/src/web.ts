import { and, eq, gt, inArray, lte, sql } from "drizzle-orm";
import type pg from "pg";
import type { Channel } from "./model.ts";
import { channel, session } from "./schema.ts";
import type { Database } from "./store.ts";

export type Session = typeof session.$inferSelect;

export async function createSession(db: Database, row: Session, now: Date): Promise<void> {
  await db.delete(session).where(lte(session.expiresAt, now));
  await db.insert(session).values(row);
}

export async function findSession(db: Database, id: string, now: Date): Promise<Session | null> {
  const rows = await db
    .select()
    .from(session)
    .where(and(eq(session.id, id), gt(session.expiresAt, now)));
  return rows[0] ?? null;
}

export async function deleteSession(db: Database, id: string): Promise<void> {
  await db.delete(session).where(eq(session.id, id));
}

export async function permittedChannels(db: Database, servers: string[]): Promise<Channel[]> {
  if (servers.length === 0) return [];
  return db.select().from(channel).where(inArray(channel.server, servers));
}

const WEB_COMMANDS = "web_command";

/** A command sent from the helper website, which the bot runs as if the user had typed it. */
export interface WebCommand {
  userId: string;
  channelId: string;
  content: string;
}

export async function sendWebCommand(db: Database, command: WebCommand): Promise<void> {
  await db.execute(sql`SELECT pg_notify(${WEB_COMMANDS}, ${JSON.stringify(command)})`);
}

/** Holds one connection of the pool until the returned function releases it. */
export async function listenForWebCommands(
  pool: pg.Pool,
  onCommand: (command: WebCommand) => void,
  onError: (error: Error) => void,
): Promise<() => void> {
  const client = await pool.connect();
  client.on("notification", ({ payload }) => {
    if (payload) onCommand(JSON.parse(payload));
  });
  client.on("error", onError);
  await client.query(`LISTEN ${WEB_COMMANDS}`);
  return () => client.release();
}
