import { readFileSync } from "node:fs";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, expect, test } from "vitest";
import { runMigrations } from "../src/connect.ts";
import { startDatabase, type TestDatabase } from "../src/testing.ts";

let database: TestDatabase;
beforeAll(async () => {
  database = await startDatabase();
});
afterAll(async () => {
  await database?.stop();
});

function normalize(dump: string): string {
  return dump
    .split("\n")
    .filter((line) => !/^\\(un)?restrict |^-- Dumped (from|by) /.test(line))
    .join("\n")
    .trim();
}

test("an empty database migrates to the expected schema", async () => {
  const dump = await database.container.exec([
    "pg_dump",
    "--schema-only",
    "--exclude-schema=drizzle",
    "-U",
    "dsabot",
    "dsabot",
  ]);
  expect(dump.exitCode, dump.stderr).toBe(0);
  const expected = readFileSync(new URL("schema.sql", import.meta.url), "utf8");
  expect(normalize(dump.output)).toBe(normalize(expected));
});

test("the migrations are recorded and running them again changes nothing", async () => {
  await runMigrations(database.db);
  const applied = await database.db.execute(sql`SELECT count(*)::int AS n FROM drizzle.__drizzle_migrations`);
  expect(applied.rows[0]).toEqual({ n: 2 });
});

test("the migrations keep the data of an existing production database", async () => {
  await database.db.execute(sql`INSERT INTO channel VALUES ('1', '2', now(), 'Alrik')`);
  await database.db.execute(sql`DROP SCHEMA drizzle CASCADE; DROP TABLE regelwiki_version`);
  await runMigrations(database.db);
  const channels = await database.db.execute(sql`SELECT count(*)::int AS n FROM channel`);
  expect(channels.rows[0]).toEqual({ n: 1 });
});
