import { and, asc, count, eq, min, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import {
  type Channel,
  type Note,
  type StatisticCount,
  type StatisticRecord,
  type Store,
  statisticsCutoff,
  type WikiHit,
  type WikiSearch,
} from "./model.ts";
import * as schema from "./schema.ts";

const { channel, note, statistic, regelwiki } = schema;

export type Database = NodePgDatabase<typeof schema>;
type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

export class PgStore implements Store {
  readonly db: Database;

  constructor(db: Database) {
    this.db = db;
  }

  async isPermitted(channelId: string): Promise<boolean> {
    const rows = await this.db.select({ id: channel.id }).from(channel).where(eq(channel.id, channelId));
    return rows.length > 0;
  }

  async addChannel(row: Channel): Promise<void> {
    await this.db.insert(channel).values(row);
  }

  async removeChannel(channelId: string): Promise<void> {
    await this.db.delete(channel).where(eq(channel.id, channelId));
  }

  async getNote(key: string, server: string): Promise<Note | null> {
    const rows = await this.db
      .select()
      .from(note)
      .where(and(eq(note.key, key), eq(note.server, server)));
    return rows[0] ?? null;
  }

  async putNote(row: Note): Promise<void> {
    await this.db
      .insert(note)
      .values(row)
      .onConflictDoUpdate({
        target: [note.key, note.server],
        set: { value: row.value, changedAt: row.changedAt, changedBy: row.changedBy },
      });
  }

  async deleteNote(key: string, server: string): Promise<void> {
    await this.db.delete(note).where(and(eq(note.key, key), eq(note.server, server)));
  }

  /** Keys compare by code point, whatever the database's collation. */
  async listNotes(server: string): Promise<Note[]> {
    return this.db
      .select()
      .from(note)
      .where(eq(note.server, server))
      .orderBy(asc(note.changedAt), sql`${note.key} collate "C"`);
  }

  async saveStatistic(row: StatisticRecord): Promise<void> {
    await this.db.transaction(async (tx) => {
      const [stats] = await tx.select({ rows: count(), oldest: min(statistic.id) }).from(statistic);
      const cutoff = statisticsCutoff(stats?.rows ?? 0, stats?.oldest ?? null);
      if (cutoff !== null) await tx.delete(statistic).where(sql`${statistic.id} <= ${cutoff}`);
      await tx.insert(statistic).values(row);
    });
  }

  async statistics(server: string): Promise<StatisticCount[]> {
    const result = await this.db.execute<StatisticCount>(sql`
      SELECT sides, roll, count(*)::int AS count
      FROM ${statistic}, unnest(${statistic.rolls}) AS roll
      WHERE ${statistic.server} = ${server}
      GROUP BY sides, roll
      ORDER BY sides, roll`);
    return result.rows;
  }
}

export class PgWikiSearch implements WikiSearch {
  readonly db: Database;
  readonly timeoutMs: number;

  constructor(db: Database, timeoutMs = 5000) {
    this.db = db;
    this.timeoutMs = timeoutMs;
  }

  /** The term is a user-supplied regular expression, which Postgres can take minutes to run. */
  find(term: string, inBody: boolean): Promise<WikiHit[]> {
    if (inBody && term === "") return Promise.resolve([]);
    return this.db.transaction(async (tx) => {
      await tx.execute(sql.raw(`SET LOCAL statement_timeout = ${Math.trunc(this.timeoutMs)}`));
      return inBody ? this.findInBody(tx, term) : this.findInTitle(tx, term);
    });
  }

  private async findInTitle(db: Transaction, term: string): Promise<WikiHit[]> {
    const result = await db.execute<{ title: string; url: string; body: string; score: number }>(
      sql`SELECT title, url, body, word_similarity(${term}, title) AS score
        FROM ${regelwiki}
        WHERE ${regelwiki.removedAt} IS NULL
        ORDER BY 4 DESC
        LIMIT 5`,
    );
    return result.rows.map((row) => ({ ...row, score: Math.trunc(Number(row.score) * 100) }));
  }

  private async findInBody(db: Transaction, term: string): Promise<WikiHit[]> {
    const result = await db.execute<{ title: string; url: string; body: string }>(sql`
      SELECT title, url, body
      FROM
        (SELECT
          title,
          url,
          body,
          (length(body) - length(regexp_replace(body, ${term}, '', 'gi'))) / length(${term}) AS o,
          parents
        FROM ${regelwiki}
        WHERE ${regelwiki.removedAt} IS NULL
        ORDER BY 4 DESC
        LIMIT 20) AS i
      WHERE o > 0
      ORDER BY array_length(i.parents, 1), o DESC
      LIMIT 5`);
    const needle = term.toLowerCase();
    return result.rows.map((row) => {
      const sections = row.body.toLowerCase().split("\n\n");
      const contained = sections.filter((section) => section.includes(needle)).length;
      return { ...row, score: Math.trunc((contained / sections.length) * 100) };
    });
  }
}
