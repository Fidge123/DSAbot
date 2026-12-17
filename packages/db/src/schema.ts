import { bigint, integer, pgTable, primaryKey, serial, text, timestamp } from "drizzle-orm/pg-core";

// Timestamps are UTC without a time zone.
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

export const regelwiki = pgTable("regelwiki", {
  url: text().primaryKey(),
  title: text().notNull(),
  body: text().notNull(),
  parents: text().array().notNull(),
  lastSeen: utc("last_seen"),
  removedAt: timestamp("removed_at", { mode: "date" }),
});

export const regelwikiVersion = pgTable(
  "regelwiki_version",
  {
    url: text()
      .notNull()
      .references(() => regelwiki.url),
    seenFrom: utc("seen_from"),
    changedAfter: timestamp("changed_after", { mode: "date" }),
    textHash: text("text_hash").notNull(),
    html: text().notNull(),
  },
  (table) => [primaryKey({ columns: [table.url, table.seenFrom] })],
);
