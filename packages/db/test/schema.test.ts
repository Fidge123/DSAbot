import { readFileSync } from "node:fs";
import { sql } from "drizzle-orm";
import { beforeAll, expect, test } from "vitest";
import { runMigrations } from "../src/connect.ts";
import { startDatabase, type TestDatabase } from "../src/testing.ts";

let database: TestDatabase;
beforeAll(async () => {
  database = await startDatabase();
  return database.stop;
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
  await expect(normalize(dump.output)).toMatchFileSnapshot("schema.sql");
});

test("the migrations are recorded and running them again changes nothing", async () => {
  const migrations = () => database.db.execute(sql`SELECT * FROM drizzle.__drizzle_migrations`);
  const { rows } = await migrations();
  expect(rows).not.toEqual([]);
  await runMigrations(database.db);
  expect((await migrations()).rows).toEqual(rows);
});

test("the migrations keep the data of an existing production database", async () => {
  const baseline = readFileSync(new URL("../drizzle/0000_baseline.sql", import.meta.url), "utf8");
  await database.db.execute(sql`DROP SCHEMA drizzle CASCADE; DROP SCHEMA public CASCADE; CREATE SCHEMA public`);
  await database.db.execute(sql.raw(baseline.replaceAll("--> statement-breakpoint", "")));
  await database.db.execute(sql`INSERT INTO channel VALUES ('1', '2', now(), 'Alrik')`);
  await database.db.execute(sql`INSERT INTO regelwiki VALUES ('https://example.org/a', 'Alrik', 'Text', '', '{}', '{}')`);
  await database.db.execute(sql`INSERT INTO note VALUES ('schips_Alrik#1', -2, '1', now(), 'Alrik')`);
  await runMigrations(database.db);
  const notes = await database.db.execute(sql`SELECT id, key, value::int, owner, is_private FROM note`);
  expect(notes.rows).toEqual([{ id: 1, key: "schips_Alrik#1", value: -2, owner: null, is_private: false }]);
  const channels = await database.db.execute(sql`SELECT count(*)::int AS n FROM channel`);
  expect(channels.rows[0]).toEqual({ n: 1 });
  const pages = await database.db.execute(sql`SELECT title, removed_at FROM regelwiki`);
  expect(pages.rows).toEqual([{ title: "Alrik", removed_at: null }]);
});
