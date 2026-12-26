import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";
import * as schema from "./schema.ts";
import type { Database } from "./store.ts";

/** The image copies the migrations next to its bundle, where this path then points. */
export const DEFAULT_MIGRATIONS = fileURLToPath(new URL("../drizzle", import.meta.url));

export function connect(url: string): { db: Database; pool: pg.Pool } {
  const pool = new pg.Pool({ connectionString: url, max: 4, keepAlive: true, keepAliveInitialDelayMillis: 60_000 });
  pool.on("error", (error) => console.error("Lost an idle database connection:", error));
  return { db: drizzle({ client: pool, schema }), pool };
}

export async function runMigrations(db: Database, migrationsFolder = DEFAULT_MIGRATIONS): Promise<void> {
  await migrate(db, { migrationsFolder });
}
