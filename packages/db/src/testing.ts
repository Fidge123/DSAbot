import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import { sql } from "drizzle-orm";
import type pg from "pg";
import { connect, runMigrations } from "./connect.ts";
import type { Database } from "./store.ts";

export const POSTGRES_IMAGE = "postgres:18";

export interface TestDatabase {
  container: StartedPostgreSqlContainer;
  db: Database;
  pool: pg.Pool;
  reset(): Promise<void>;
  stop(): Promise<void>;
}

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
      await db.execute(
        sql`TRUNCATE channel, note, statistic, regelwiki, regelwiki_version, publikation, zauber, zaubererweiterung, liturgie, liturgieerweiterung, talent, kampftechnik, gift, krankheit, elixier, pflanze, waffe, ruestung, sonderfertigkeit, vorteil, kreatur, kreaturangriff, kreaturkunde, wurftabelle, wurfergebnis RESTART IDENTITY`,
      );
    },
    async stop() {
      await pool.end();
      await container.stop();
    },
  };
}
