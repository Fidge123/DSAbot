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

export interface Store {
  isPermitted(channelId: string): Promise<boolean>;
  addChannel(channel: { id: string; server: string; addedAt: Date; addedBy: string }): Promise<void>;
  removeChannel(channelId: string): Promise<void>;
  getNote(key: string, server: string): Promise<Note | null>;
  putNote(note: Note): Promise<void>;
  deleteNote(key: string, server: string): Promise<void>;
  listNotes(server: string): Promise<Note[]>;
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
  find(term: string, inBody: boolean): Promise<WikiHit[]>;
}

export class WikiUnavailableError extends Error {}

export const STATISTICS_LIMIT = 2000;
