import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";
import * as schema from "./schema.ts";
import type { Database } from "./store.ts";

/** The migrations next to this package; the image copies them next to its bundle. */
export const DEFAULT_MIGRATIONS = fileURLToPath(new URL("../drizzle", import.meta.url));

/** A pool for the URL, which may point at a socket directory with `?host=/run/postgresql`. */
export function connect(url: string): { db: Database; pool: pg.Pool } {
  const pool = new pg.Pool({ connectionString: url, max: 4 });
  return { db: drizzle({ client: pool, schema }), pool };
}

export async function runMigrations(db: Database, migrationsFolder = DEFAULT_MIGRATIONS): Promise<void> {
  await migrate(db, { migrationsFolder });
}
