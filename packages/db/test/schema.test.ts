import { readFileSync } from "node:fs";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, expect, test } from "vitest";
import { runMigrations } from "../src/connect.ts";
import { startDatabase, type TestDatabase } from "./postgres.ts";

let database: TestDatabase;
beforeAll(async () => {
  database = await startDatabase();
});
afterAll(async () => {
  await database?.stop();
});

/** Drops lines that differ between any two dumps: the random \restrict key and the versions. */
function normalize(dump: string): string {
  return dump
    .split("\n")
    .filter((line) => !/^\\(un)?restrict |^-- Dumped (from|by) /.test(line))
    .join("\n")
    .trim();
}

test("an empty database migrates to the production schema", async () => {
  const dump = await database.container.exec([
    "pg_dump",
    "--schema-only",
    "--exclude-schema=drizzle",
    "-U",
    "dsabot",
    "dsabot",
  ]);
  expect(dump.exitCode, dump.stderr).toBe(0);
  const production = readFileSync(new URL("production-schema.sql", import.meta.url), "utf8");
  expect(normalize(dump.output)).toBe(normalize(production));
});

test("the migration is recorded and running it again changes nothing", async () => {
  await runMigrations(database.db);
  const applied = await database.db.execute(sql`SELECT count(*)::int AS n FROM drizzle.__drizzle_migrations`);
  expect(applied.rows[0]).toEqual({ n: 1 });
});

test("the baseline leaves an existing production database alone", async () => {
  // Production already has the tables but no drizzle schema; the first deploy runs the baseline there.
  await database.db.execute(sql`INSERT INTO channel VALUES ('1', '2', now(), 'Alrik')`);
  await database.db.execute(sql`DROP SCHEMA drizzle CASCADE`);
  await runMigrations(database.db);
  const channels = await database.db.execute(sql`SELECT count(*)::int AS n FROM channel`);
  expect(channels.rows[0]).toEqual({ n: 1 });
});
