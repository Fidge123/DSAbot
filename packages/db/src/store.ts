import type { CheckState } from "@dsabot/rules";
import { and, asc, count, eq, isNull, lte, min, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type {
  Channel,
  LastCheck,
  Note,
  RollTableRow,
  StatisticCount,
  StatisticRecord,
  Store,
  WikiHit,
  WikiSearch,
} from "./model.ts";
import * as schema from "./schema.ts";

const { channel, lastCheck, note, schips, statistic, regelwiki, wurftabelle, wurfergebnis } = schema;

export type Database = NodePgDatabase<typeof schema>;

export const STATISTICS_LIMIT = 20_000;

function isLastCheck(userId: string, server: string) {
  return and(eq(lastCheck.userId, userId), eq(lastCheck.server, server));
}

export class PgStore implements Store {
  readonly db: Database;

  constructor(db: Database) {
    this.db = db;
  }

  async isPermitted(channelId: string): Promise<boolean> {
    return (await this.db.$count(channel, eq(channel.id, channelId))) > 0;
  }

  async addChannel(row: Channel): Promise<void> {
    await this.db.insert(channel).values(row);
  }

  async removeChannel(channelId: string): Promise<void> {
    await this.db.delete(channel).where(eq(channel.id, channelId));
  }

  async getNote(id: number): Promise<Note | null> {
    const rows = await this.db.select().from(note).where(eq(note.id, id));
    return rows[0] ?? null;
  }

  async findNote(key: string, server: string, owner: string | null): Promise<Note | null> {
    const isOwner = owner === null ? isNull(note.owner) : eq(note.owner, owner);
    const rows = await this.db
      .select()
      .from(note)
      .where(and(eq(note.key, key), eq(note.server, server), isOwner));
    return rows[0] ?? null;
  }

  async putNote({ key, value, server, changedAt, changedBy, owner, ownerName, isPrivate }: Omit<Note, "id">): Promise<Note> {
    // Without the id, which callers may pass along with a note that was replaced in the meantime.
    const row = { key, value, server, changedAt, changedBy, owner, ownerName, isPrivate };
    const [saved] = await this.db
      .insert(note)
      .values(row)
      .onConflictDoUpdate({ target: [note.key, note.server, note.owner], set: row })
      .returning();
    return saved as Note;
  }

  async deleteNote(id: number): Promise<void> {
    await this.db.delete(note).where(eq(note.id, id));
  }

  /** Keys compare by code point, whatever the database's collation. */
  async listNotes(server: string): Promise<Note[]> {
    return this.db
      .select()
      .from(note)
      .where(eq(note.server, server))
      .orderBy(asc(note.changedAt), sql`${note.key} collate "C"`);
  }

  async getSchips(userId: string, server: string): Promise<number | null> {
    const rows = await this.db
      .select()
      .from(schips)
      .where(and(eq(schips.userId, userId), eq(schips.server, server)));
    return rows[0]?.value ?? null;
  }

  async setSchips(userId: string, server: string, value: number): Promise<void> {
    await this.db
      .insert(schips)
      .values({ userId, server, value })
      .onConflictDoUpdate({ target: [schips.userId, schips.server], set: { value } });
  }

  async getLastCheck(userId: string, server: string): Promise<LastCheck | null> {
    const rows = await this.db.select().from(lastCheck).where(isLastCheck(userId, server));
    return rows[0] ?? null;
  }

  async putLastCheck(userId: string, server: string, check: CheckState): Promise<void> {
    await this.db
      .insert(lastCheck)
      .values({ userId, server, check })
      .onConflictDoUpdate({ target: [lastCheck.userId, lastCheck.server], set: { check } });
  }

  async setLastMessage(userId: string, server: string, message: LastCheck["message"]): Promise<void> {
    await this.db.update(lastCheck).set({ message }).where(isLastCheck(userId, server));
  }

  async saveStatistic(row: StatisticRecord): Promise<void> {
    await this.db.transaction(async (tx) => {
      const [stats] = await tx.select({ rows: count(), oldest: min(statistic.id) }).from(statistic);
      const excess = (stats?.rows ?? 0) - STATISTICS_LIMIT;
      if (excess > 0) await tx.delete(statistic).where(lte(statistic.id, (stats?.oldest ?? 0) + excess + 100));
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

  constructor(db: Database) {
    this.db = db;
  }

  async find(term: string, inBody: boolean): Promise<WikiHit[]> {
    if (!inBody) return this.findInTitle(term);
    return term === "" ? [] : this.findInBody(term);
  }

  async titles(term: string): Promise<string[]> {
    const position = sql`strpos(lower(title), lower(${term}::text))`;
    const result = await this.db.execute<{ title: string }>(sql`
      SELECT title
      FROM ${regelwiki}
      WHERE ${regelwiki.removedAt} IS NULL AND ${position} > 0
      GROUP BY title
      ORDER BY min(${position}), title
      LIMIT 25`);
    return result.rows.map(({ title }) => title);
  }

  async rollTable(url: string): Promise<RollTableRow[]> {
    const { kategorie, von, bis, name, text } = wurfergebnis;
    return this.db
      .select({ kategorie, von, bis, name, text })
      .from(wurfergebnis)
      .innerJoin(wurftabelle, eq(wurfergebnis.eintragId, wurftabelle.id))
      .where(eq(wurftabelle.url, url))
      .orderBy(asc(wurfergebnis.nr));
  }

  private async findInTitle(term: string): Promise<WikiHit[]> {
    const result = await this.db.execute<{ title: string; url: string; body: string; score: number }>(
      sql`SELECT title, url, body, word_similarity(${term}, title) AS score
        FROM ${regelwiki}
        WHERE ${regelwiki.removedAt} IS NULL
        ORDER BY 4 DESC, length(title)
        LIMIT 5`,
    );
    return result.rows.map((row) => ({ ...row, score: Math.trunc(row.score * 100) }));
  }

  private async findInBody(term: string): Promise<WikiHit[]> {
    const result = await this.db.execute<{ title: string; url: string; body: string }>(sql`
      SELECT title, url, body
      FROM
        (SELECT
          title,
          url,
          body,
          (length(body) - length(replace(lower(body), lower(${term}::text), ''))) / length(${term}::text) AS o,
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
