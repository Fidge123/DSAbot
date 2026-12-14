// The tables Pony created, unchanged; test/production-schema.sql is the reference.
import { bigint, integer, pgTable, primaryKey, serial, text, timestamp } from "drizzle-orm/pg-core";

// Timestamps are naive UTC, as Pony wrote them.
const utc = (name: string) => timestamp(name, { mode: "date" }).notNull();

export const channel = pgTable("channel", {
  id: text().primaryKey(),
  server: text().notNull(),
  addedAt: utc("added_at"),
  addedBy: text("added_by").notNull(),
});

export const note = pgTable(
  "note",
  {
    key: text().notNull(),
    value: bigint({ mode: "bigint" }).notNull(),
    server: text().notNull(),
    changedAt: utc("changed_at"),
    changedBy: text("changed_by").notNull(),
  },
  (table) => [primaryKey({ name: "note_pkey", columns: [table.key, table.server] })],
);

export const statistic = pgTable("statistic", {
  id: serial().primaryKey(),
  user: text().notNull(),
  rollType: text("roll_type").notNull(),
  rolls: integer().array().notNull(),
  sides: integer().notNull(),
  server: text().notNull(),
  createdAt: utc("created_at"),
});

const regelwikiColumns = () => ({
  url: text().primaryKey(),
  title: text().notNull(),
  body: text().notNull(),
  html: text().notNull(),
  children: text().array().notNull(),
  parents: text().array().notNull(),
});

export const regelwiki = pgTable("regelwiki", regelwikiColumns());
export const regelwikiBackup = pgTable("regelwikibackup", regelwikiColumns());
