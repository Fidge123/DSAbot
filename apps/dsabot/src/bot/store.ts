import type { NoteRow, StatisticRow } from "@dsabot/rules";

export interface Note extends NoteRow {
  server: string;
  changedBy: string;
}

export interface StatisticRecord {
  user: string;
  rollType: string;
  rolls: number[];
  sides: number;
  server: string;
  createdAt: Date;
}

/** Persistence of channels, notes and statistics; production uses PostgreSQL, the tests memory. */
export interface Store {
  isPermitted(channelId: string): Promise<boolean>;
  addChannel(channel: { id: string; server: string; addedAt: Date; addedBy: string }): Promise<void>;
  removeChannel(channelId: string): Promise<void>;
  getNote(key: string, server: string): Promise<Note | null>;
  /** Inserts or replaces the note with this key and server. */
  putNote(note: Note): Promise<void>;
  deleteNote(key: string, server: string): Promise<void>;
  /** Notes of a server, ordered by change time, then key. */
  listNotes(server: string): Promise<Note[]>;
  /** Stores rolls and keeps the table at about 2,000 rows, like save_check in bot/stats.py. */
  saveStatistic(record: StatisticRecord): Promise<void>;
  statistics(server: string): Promise<StatisticRow[]>;
}

export interface WikiHit {
  title: string;
  url: string;
  body: string;
  score: number;
}

export interface WikiSearch {
  /** The five best hits by title similarity, or with inBody by occurrences in the body. */
  find(term: string, inBody: boolean): Promise<WikiHit[]>;
}

export class WikiUnavailableError extends Error {}

export const STATISTICS_LIMIT = 2000;
