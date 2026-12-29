import { and, eq, gt, inArray, lte, sql } from "drizzle-orm";
import type pg from "pg";
import type { Channel } from "./model.ts";
import { channel, webSession } from "./schema.ts";
import type { Database } from "./store.ts";

export type WebSession = typeof webSession.$inferSelect;

export async function createWebSession(db: Database, row: WebSession, now: Date): Promise<void> {
  await db.delete(webSession).where(lte(webSession.expiresAt, now));
  await db.insert(webSession).values(row);
}

export async function findWebSession(db: Database, id: string, now: Date): Promise<WebSession | null> {
  const rows = await db
    .select()
    .from(webSession)
    .where(and(eq(webSession.id, id), gt(webSession.expiresAt, now)));
  return rows[0] ?? null;
}

export async function deleteWebSession(db: Database, id: string): Promise<void> {
  await db.delete(webSession).where(eq(webSession.id, id));
}

export async function permittedChannels(db: Database, servers: string[]): Promise<Channel[]> {
  return db.select().from(channel).where(inArray(channel.server, servers));
}

const WEB_COMMANDS = "web_command";

export interface SlashCommand {
  /** With the subcommand, such as "notiz setzen". */
  name: string;
  options: Record<string, string | number | boolean | undefined>;
}

/** A slash command sent from the helper website, which the bot runs as if the user had used it. */
export interface WebCommand extends SlashCommand {
  userId: string;
  channelId: string;
  /** The command as the user sees it, which the bot quotes. */
  text: string;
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
    try {
      onCommand(JSON.parse(payload ?? ""));
    } catch (error) {
      console.error(`Ignoring malformed web command ${payload}:`, error);
    }
  });
  client.on("error", onError);
  await client.query(`LISTEN ${WEB_COMMANDS}`);
  return () => client.release();
}
