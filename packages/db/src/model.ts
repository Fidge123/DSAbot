import type { channel, note, statistic } from "./schema.ts";

export type Channel = typeof channel.$inferSelect;
export type Note = typeof note.$inferSelect;
export type StatisticRecord = Omit<typeof statistic.$inferInsert, "id">;
export type StatisticRolls = Pick<typeof statistic.$inferSelect, "sides" | "rolls">;

export interface Store {
  isPermitted(channelId: string): Promise<boolean>;
  addChannel(channel: Channel): Promise<void>;
  removeChannel(channelId: string): Promise<void>;
  getNote(key: string, server: string): Promise<Note | null>;
  putNote(note: Note): Promise<void>;
  deleteNote(key: string, server: string): Promise<void>;
  listNotes(server: string): Promise<Note[]>;
  saveStatistic(record: StatisticRecord): Promise<void>;
  statistics(server: string): Promise<StatisticRolls[]>;
}

export interface WikiHit {
  title: string;
  url: string;
  body: string;
  score: number;
}

export interface WikiSearch {
  find(term: string, inBody: boolean): Promise<WikiHit[]>;
}

export const STATISTICS_LIMIT = 20_000;

/** Rows with an id up to the returned one are deleted before the next insert, or none if it is null. */
export function statisticsCutoff(rows: number, oldestId: number | null): number | null {
  const excess = rows - STATISTICS_LIMIT;
  return excess > 0 ? (oldestId ?? 0) + excess + 100 : null;
}
