import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import { sql } from "drizzle-orm";
import type pg from "pg";
import { connect, runMigrations } from "../src/connect.ts";
import type { Database } from "../src/store.ts";

/** The production version; the role and database are both dsabot, as on the server. */
export const POSTGRES_IMAGE = "postgres:18";

export interface TestDatabase {
  container: StartedPostgreSqlContainer;
  db: Database;
  pool: pg.Pool;
  /** Empties every table, keeping the schema. */
  reset(): Promise<void>;
  stop(): Promise<void>;
}

/** Starts PostgreSQL in Docker and migrates it. */
export async function startDatabase(): Promise<TestDatabase> {
  const container = await new PostgreSqlContainer(POSTGRES_IMAGE)
    .withUsername("dsabot")
    .withPassword("dsabot")
    .withDatabase("dsabot")
    .start();
  const { db, pool } = connect(container.getConnectionUri());
  await runMigrations(db);
  return {
    container,
    db,
    pool,
    async reset() {
      await db.execute(sql`TRUNCATE channel, note, statistic, regelwiki, regelwikibackup RESTART IDENTITY`);
    },
    async stop() {
      await pool.end();
      await container.stop();
    },
  };
}
