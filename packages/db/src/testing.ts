import { PostgreSqlContainer } from "@testcontainers/postgresql";
import { sql } from "drizzle-orm";
import { connect, runMigrations } from "./connect.ts";

export type TestDatabase = Awaited<ReturnType<typeof startDatabase>>;

export async function startDatabase() {
  const container = await new PostgreSqlContainer("postgres:18")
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
        sql`TRUNCATE channel, note, schips, last_check, statistic, web_session, regelwiki RESTART IDENTITY CASCADE`,
      );
    },
    async stop() {
      await pool.end();
      await container.stop();
    },
  };
}
